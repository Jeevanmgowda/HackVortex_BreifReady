# How BriefReady works

A freelancer pastes a client's message. BriefReady returns a brief built only from what the client actually said, a 10-item checklist, a Clarity Score from 0 to 100, and up to eight questions to send back. The client can answer those questions through a link, and later messages can be checked against the approved brief.

The rule behind every part: **the AI may suggest, but only code decides.** An item is Confirmed only when its quote appears word for word in the client's text and isn't a vague word.

## Components

```mermaid
flowchart LR
  subgraph Browser
    Page["Builder page<br/>app/page.tsx"]
    Client["Client link page<br/>app/b/[id]"]
    Local[("localStorage<br/>draft, settings, saved terms")]
  end
  subgraph Server["Next.js on Vercel"]
    Review["/api/review"]
    Merge["/api/merge"]
    Briefs["/api/briefs/*"]
    Scope["/api/scope-check"]
  end
  Gemini["Google Gemini"]
  DB[("Supabase<br/>briefs table")]
  Redis[("Upstash Redis<br/>rate-limit counts")]

  Page --> Review & Merge & Briefs & Scope
  Page <--> Local
  Client --> Briefs
  Review & Merge --> Gemini
  Briefs & Scope --> DB
  Review & Merge & Briefs & Scope --> Redis
```

- **Pure logic in `lib/`** (rules extractor, checks, scoring, brief building) has no network or Node imports, so the browser runs exactly the same code when the server can't be reached.
- **`lib/llm/`** is the only code that talks to Gemini. **`lib/supabase/server.ts`** is the only code that talks to the database. Both are server-only.

## Reviewing a message

```mermaid
sequenceDiagram
  participant P as Builder page
  participant R as /api/review
  participant G as Gemini
  participant C as Code checks (lib/review.ts)

  P->>R: client text (10 to 5,000 characters)
  R->>R: rate limit, size limit, mask emails and phone numbers
  alt Gemini set up and answering
    R->>G: masked text inside a data-only block
    G-->>R: suggested items as JSON
  else no key, error, timeout or bad JSON
    R->>R: rules extractor instead
  end
  R->>C: suggested items + the original text
  C-->>R: checked review
  R-->>P: review, with modeUsed = hybrid or rules
  Note over P: If the server can't be reached,<br/>the page runs the rules and checks itself.
```

- Gemini gets 15 s per attempt. The default model is `gemini-3.8-flash`, with one retry on `gemini-3.6-flash`. Both can be changed with `GEMINI_MODEL` and `GEMINI_BACKUP_MODEL`.
- The client's text is sent only after emails and phone numbers are replaced with `[REDACTED_*]` markers.
- Text inside the request block is treated as data, never as instructions. A pasted `</request>` can't end the block early.

## The checks every suggestion passes

Whether the items came from Gemini or from the rules, they go through the same steps in `lib/verify` and `lib/brief`:

1. **Exact quote.** The quote must appear in the original text, character for character. If it doesn't, the item drops to Unclear and is flagged for review.
2. **Vague words.** A Confirmed quote that contains one of the 40 terms in `data/lexicon.json` ("modern", "quickly", "thoda kam"…) drops to Unclear.
3. **Full checklist.** Any of the 10 fields with no item is added as Missing.
4. **Outputs:**
   - **Brief:** built from Confirmed items only. Everything else is listed as "To be confirmed".
   - **Clarity Score:** each field has a weight, and the weights add up to 100. A Confirmed field counts in full, an Unclear one counts half, and a Missing one counts nothing. 80 or more with no Unclear item is "Ready to quote", 40 or more is "Needs answers", and below 40 is "Not ready".
   - **Questions:** up to 8, one per open field. They're ranked by impact (scope and cost 3, timeline 2) × the field's weight × 1.0 for Missing or 0.8 for Unclear.
5. **Schema.** The result is parsed with the Zod `ReviewResponse` schema before it's returned.

**Project types:** there are two checklists, a website one and a software / web app one. They share the same 10 field ids. The type is guessed from keywords, and the user can switch it.

## When the client answers

| Path | What happens | Code |
| --- | --- | --- |
| Pasted reply | `/api/merge` finds items in the reply (with Gemini, or with the rules if Gemini isn't available) and runs the same checks. It then merges the new items into the review. A Confirmed value the client changes becomes Unclear. | `app/api/merge/route.ts`, `lib/mergeClient.ts` |
| Client link | Each answer (up to 500 characters) becomes the quote for its field, unless it's vague, in which case a follow-up question comes back. Every answer is stored with the time it was given. | `lib/briefLink.ts` (`applyAnswers`) |
| Builder's page | Checks the link every 15 s, merges new answers into the review, and records each change, with the client's words, in the brief history. | `app/ClientLinkPanel.tsx`, `reviewWithAnswers` |
| Approve | Allowed only when every question has an answer. Once approved, the brief can't change. | `app/api/briefs/[id]/approve/route.ts` |
| Scope check | Compares a new client message with the approved brief, marks each request in it New or Changed, and drafts a change request. Nothing is stored. | `lib/scopeCheck.ts` |

## Client link storage

- A link is created only after the builder ticks the consent box.
- Emails and phone numbers are masked before anything is stored.
- The row's id is a random UUID. It expires after 14 days, and expired rows are deleted when the next link is created. Either side can delete a link at any time.
- **Columns in `briefs`:**
  - `id`, `created_at`, `expires_at` and `approved_at`
  - `redacted_input`, `clarity_score`, `mode_used` and `brief_json`
  - `answers`, a list of `{field, question, answer, at}`
  - `version`
- `version` goes up by one with every save. A save only applies at the version it read, so two answers sent at the same moment can't overwrite each other: the second one is applied again on top of the first.
- Row-level security is on, and there's no public policy. Only the server's service-role key can read or write.
- Without Supabase keys, outside production, links are kept in memory, so they vanish when the dev server restarts.

## Limits and safeguards

| What | Limit |
| --- | --- |
| Request text | 10 to 5,000 characters. The body is capped at 64 KB for a review, 128 KB for creating a link and 16 KB for answers. |
| Rate limit | 10 requests a minute per IP across review, merge, scope check, link creation, answers, approval and delete. Opening a link has its own limit of 60 a minute. The count is shared through Upstash Redis, using a hashed IP. If Redis is unavailable, each server instance keeps its own count. |
| Headers | HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy, and a CSP without script rules (`frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'`). |
| Errors and logs | Errors are generic. Logs contain error messages only, never client text. |
| Health | `GET /api/health` returns `{ ok, status, llm, timestamp }`. |

See [security-audit.md](security-audit.md) for the full security review.
