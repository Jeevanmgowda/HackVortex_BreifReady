# BriefReady Architecture

BriefReady turns a raw, vague client message into a structured project brief, a 10-point checklist, a 0–100 Clarity Score, and prioritized follow-up questions. There is one mode: Google Gemini suggests the items on the server, and if Gemini is unconfigured, slow or fails, the built-in rules take over. If the server can't be reached at all, the same rules run in the browser.

> **Key message:** **The AI only suggests. Code checks every quote, so nothing made up can be shown as Confirmed.**

---

## 1. Where things run

```mermaid
flowchart LR
  U["User pastes client message"] --> UI["Next.js page<br/>app/page.tsx"]
  UI --> API["POST /api/review<br/>app/api/review/route.ts"]
  UI -- "Server unreachable" --> R["Rules extractor<br/>lib/rules/extractor.ts (browser)"]
  API --> RED["Redact emails & phones<br/>lib/redact.ts"]
  RED -- "GEMINI_API_KEY set" --> G["Google Gemini<br/>gemini-3.8-flash suggests items"]
  RED -- "No API key" --> FB["Fall back to rules extractor<br/>modeUsed = rules"]
  G -- "Timeout / error / bad JSON" --> FB
  G -- "Valid JSON items" --> V["Verify gates & brief builder<br/>lib/verify + lib/brief"]
  FB --> V
  R --> V
  V --> OUT["Clarity Score · brief · checklist · questions"]
  OUT --> UI
  UI -- "Autosave draft text" --> LS[("Browser localStorage<br/>key: briefready-draft")]
```

Every review sends redacted text to the server; whichever extractor runs, the same deterministic code checks run before a result is returned.

---

## 2. How an answer is checked

```mermaid
flowchart TD
  A["Raw items from rules or Google Gemini<br/>(drop 'other', add lexicon vague hits)"] --> Q["1. Quote check (lib/verify/quote.ts)<br/>Exact substring in original text?<br/>Fail -> label: unclear, needsReview: true"]
  Q --> W["2. Vague-word check (lib/verify/vague.ts)<br/>Confirmed quote matches 29-term lexicon?<br/>Match -> demote to unclear"]
  W --> C["3. Checklist merge (lib/verify/checklist.ts)<br/>Any of 10 fields missing -> inject as missing"]
  C --> B["Brief (lib/brief/assemble.ts)<br/>Confirmed items only; rest go to To be confirmed"]
  C --> S["Clarity Score 0-100 (lib/brief/clarity.ts)<br/>Full weight for confirmed fields, half for unclear"]
  C --> QS["0-8 Questions (lib/brief/assemble.ts)<br/>Ranked by impactWeight x fieldWeight x labelBoost"]
  B & S & QS --> RR["Zod ReviewResponse.parse<br/>lib/review.ts & lib/schema.ts"]
```

Every AI or rule suggestion must pass three code checks in order—exact quote matching against the original message, vague-word demotion, and 10-field checklist completion—before deterministic code builds the brief, score, and questions.

---

## 3. One request end to end

```mermaid
sequenceDiagram
  participant B as Browser (app/page.tsx)
  participant API as POST /api/review
  participant RED as Redactor (lib/redact.ts)
  participant LLM as Google Gemini (gemini-3.8-flash)
  participant VG as Verify Gates and Brief (lib/review.ts)

  alt Server reachable
    B->>API: POST /api/review { text, mode: "hybrid" }
    API->>API: Check body <= 64 KB (413) & Zod 10..5000 chars (400)
    API->>RED: redactPII(text)
    RED-->>API: redactedText ([REDACTED_EMAIL], [REDACTED_PHONE])

    alt GEMINI_API_KEY is set
      API->>LLM: extractWithLLM(redactedText) [15s timeout, 1 retry]
      alt Gemini returns valid JSON items
        LLM-->>API: raw items
        API->>VG: finalize(originalText, rawItems, "hybrid")
        VG-->>API: Zod-validated ReviewResponse (modeUsed: "hybrid")
        API-->>B: 200 ReviewResponse
      else Timeout, API error, or invalid JSON
        LLM-->>API: error
        API->>VG: reviewRules(originalText)
        VG-->>API: Zod-validated ReviewResponse (modeUsed: "rules")
        API-->>B: 200 ReviewResponse
      end
    else GEMINI_API_KEY is missing
      API->>VG: reviewRules(originalText)
      VG-->>API: Zod-validated ReviewResponse (modeUsed: "rules")
      API-->>B: 200 ReviewResponse
    end
  else Network error or 5xx
    B->>B: reviewRules(text) locally, shows "AI is unavailable" note
  end
```

The server strips emails and phone numbers before calling Google Gemini, checks Gemini's quotes against the original unredacted text, and automatically falls back to the built-in rules if Gemini is unconfigured, slow, or fails.

---

## 3b. Client link and scope check (Round 3)

```mermaid
flowchart LR
  B["Builder, Questions tab<br/>app/ClientLinkPanel.tsx"] -- "consent ticked" --> C["POST /api/briefs"]
  C --> S[("Supabase table briefs<br/>(in memory without keys, dev only)")]
  CL["Client page /b/[id]<br/>app/b/[id]/ClientBrief.tsx"] --> G["GET /api/briefs/[id]<br/>open questions only"]
  CL --> A["POST /api/briefs/[id]/answers<br/>lib/briefLink.ts applyAnswers"]
  CL --> AP["POST /api/briefs/[id]/approve"]
  G --> S
  A --> S
  AP --> S
  B -- "polls" --> G
  B -- "client's next message" --> SC["POST /api/scope-check<br/>lib/scopeCheck.ts (rules only)"]
  SC -- "briefId" --> S
```

| Step | What happens | Source |
| --- | --- | --- |
| Create link | Needs `consent: true`. Emails and phone numbers are masked, then the request and its review are stored under a random UUID that expires in 14 days. Expired rows are deleted each time a link is created | `app/api/briefs/route.ts`, `lib/supabase/server.ts` (`createBrief`, `LINK_DAYS`) |
| Client view | Returns only the open questions and the confirmed brief; never the builder's notes or the original request. 404 once expired or deleted | `lib/briefLink.ts` (`publicView`, `openQuestions`) |
| Answers | Up to 500 characters each. The rules extractor reads the answer; if it finds nothing for that field, the whole answer becomes the quote. Vague words still make it Unclear, which brings back a follow-up question. Each answer is kept with its time (the dated record) | `lib/briefLink.ts` (`applyAnswers`) |
| Builder update | The builder's page polls the link and merges the answers into its review the same way the server does, so the score, items and questions move | `lib/briefLink.ts` (`reviewWithAnswers`) |
| Approve | Allowed once every open question has an answer (else HTTP `409`). Approving twice returns the same approved brief; an answer after approval gets `409`. Every link route is rate limited and returns 404 for an expired, deleted or wrong ID | `app/api/briefs/[id]/approve/route.ts` |
| Delete | Either side; removes the row | `DELETE /api/briefs/[id]` |
| Scope check | Takes an approved link's ID, or the brief itself (approved outside BriefReady). Flags each request in the new message as **New** or **Changed**, quoting the client, and drafts a change request. Stores nothing | `app/api/scope-check/route.ts`, `lib/scopeCheck.ts` |
| Storage rules | Row-level security on; only the server's service-role key can read or write. No public policy | `supabase/schema.sql` |

The `briefs` table holds `id`, `created_at`, `expires_at`, `approved_at`, `redacted_input`, `clarity_score`, `mode_used`, `brief_json` and `answers` (a list of `{field, question, answer, at}`).

---

## 4. Layers and boundary rules

```mermaid
flowchart TB
  P["Presentation & Browser State<br/>app/page.tsx · app/layout.tsx"] --> API["API Routes<br/>app/api/review/route.ts · app/api/health/route.ts"]
  API --> D["Pure Domain (browser + server)<br/>lib/schema.ts · lib/review.ts · lib/rules/extractor.ts<br/>lib/verify/* · lib/brief/* · lib/redact.ts · data/*.json"]
  P -- "Client fallback" --> D
  API --> EXT["External AI Adapter<br/>lib/llm/client.ts · lib/llm/prompt.ts -> @google/genai"]
  EXT -. "Item schema only" .-> D
```

The codebase separates the browser interface, API route handlers, pure verification and scoring logic, and the external Gemini adapter so the core checking logic can run identically in both the browser and the server.

### Boundary rules and enforcement

| Boundary rule | Reality in code | Enforced in `eslint.config.mjs`? |
| --- | --- | --- |
| UI (`app/page.tsx`) must not import `lib/llm/*` | **Respected** — `app/page.tsx` only imports `@/data/samples.json`, `@/lib/review`, and `@/lib/schema` | **Yes** — `no-restricted-imports` stops the page and browser code from importing `@/lib/llm`, `@google/genai`, `@upstash/*` or `@/lib/sharedRateLimit` |
| Domain (`lib/verify/*`, `lib/brief/*`, `lib/rules/*`) stays pure (no Node/network/LLM imports) | **Respected** — pure TypeScript + JSON only (`lib/brief/*` and `lib/rules/extractor.ts` import `lib/verify/checklist.ts` as well as `lib/schema.ts` and `data/*.json`) | **Yes** — `no-restricted-imports` stops domain code from importing `@/lib/llm`, `next`, `node:*`, `@google/genai` or `@/app/*` |
| Client-side PII redaction before sending to `/api/review` | **Not implemented** — `app/page.tsx` shows a user tip; `redactPII` runs only server-side in `app/api/review/route.ts` | N/A |

---

## 5. Guarantees and limits

| Area | Implemented behavior / limit | Source |
| --- | --- | --- |
| Body size cap | `64 KB` (`65,536` bytes/chars) -> HTTP `413` (`payload_too_large`) | `app/api/review/route.ts:11-18` |
| Malformed JSON | HTTP `400` (`invalid_input`, no internal detail exposed) | `app/api/review/route.ts:19-34` |
| Request text length | `10` to `5,000` characters (trimmed) -> HTTP `400` (`invalid_input`) | `lib/schema.ts:88`, `app/api/review/route.ts:23-34`, `app/page.tsx:10,148-149` |
| Rate limiting | `10` requests a minute per IP (first `x-forwarded-for` address) on `/api/review`, `/api/merge`, `/api/scope-check` and the `/api/briefs` routes -> HTTP `429` with `Retry-After`. With `UPSTASH_REDIS_REST_URL` / `_TOKEN` (or Vercel's `KV_REST_API_URL` / `_TOKEN`) set, one shared count in Upstash Redis across all instances: a one-minute window keyed by a SHA-256 hash of the IP, expiring after two minutes. Without the keys, or if Redis fails or takes over 2 s, it falls back to a per-instance in-memory sliding window | `lib/sharedRateLimit.ts` (`checkReviewRateLimit` for `/api/review`, `limitRequest` for the others), in-memory fallback `lib/rateLimit.ts` (`checkRateLimit`, `memoryLimit`) |
| Answer Merge | `POST /api/merge { text, answers, mode, prevItems }`: Hybrid extracts items from the redacted answers with Gemini, runs the same code gates on them, then merges into `prevItems` (a changed confirmed value becomes `unclear`). Falls back to rules without a key or on error, and to a browser-side rules merge if the API can't be reached | `app/api/merge/route.ts`, `lib/mergeClient.ts` (`mergeReview`) |
| LLM provider & model | Google Gemini via `@google/genai`, code default `gemini-3.8-flash` (`GEMINI_MODEL` override); one retry on `gemini-3.6-flash` (`GEMINI_BACKUP_MODEL` override). The live deploy sets `gemini-3.5-flash-lite` and `gemini-3.1-flash-lite` | `package.json:15`, `lib/llm/client.ts:1,13` |
| LLM timeout & retry | `15,000 ms` (`15s`) timeout per attempt via `AbortController`; on any failure, one retry on the backup model, then fallback to rules | `lib/llm/client.ts:12-15,65-98` |
| PII redaction | Server masks emails (`[REDACTED_EMAIL]`) and phones (`[REDACTED_PHONE]`) before LLM call; quotes verified against original text | `app/api/review/route.ts:40-48`, `lib/redact.ts:25-39` |
| Checklist fields | `10` fixed fields (`scope`, `pages`, `features`, `content_owner`, `design_refs`, `deadline`, `budget`, `hosting`, `done_criteria`, `revisions`), weights sum to `100`; omitted fields become `missing` | `data/checklist.website.json`, `lib/verify/checklist.ts` |
| Project types | Two checklists with the same 10 field ids: **website** and **software / web app** (Product goal, Screens and modules, Features and integrations, Data and content, Users and design, Deadline, Budget, Infrastructure, Acceptance criteria, Support and maintenance). `detectProjectType` picks software when software words (app, platform, dashboard, API, AI, computer vision…) clearly outnumber website words; the user can switch type, which re-runs the review with `projectType` set. The type sets titles, weights, default questions and the AI prompt's field descriptions, and is saved with the review (`projectType`, default `website` for older drafts) | `data/checklist.software.json`, `lib/verify/checklist.ts` (`checklistFor`, `detectProjectType`), `lib/llm/prompt.ts` |
| Clarity Score | `0`–`100` integer; `confirmed` = full weight, `unclear` = half weight, `missing` = `0`, rounded; bands: `>= 80` with no `unclear` item Ready, `40–79` (or `>= 80` with any `unclear` item) Needs answers, `< 40` Not ready; the score's colour follows the band | `lib/brief/clarity.ts:4-39` |
| Follow-up questions | `0` to `8` questions (`.slice(0, 8)`), at most 1 per non-confirmed field, ranked by `impactWeight * fieldWeight * labelBoost` (`scope`/`cost`=3, `timeline`=2; `missing`=1.0, `unclear`=0.8) | `lib/brief/assemble.ts:16-20,89-118` |
| Output contract | Final `ReviewResponse` validated via `ReviewResponse.parse(...)` (Zod) | `lib/review.ts:36`, `lib/schema.ts:93-100` |
| Persistence | Browser `localStorage` draft (`"briefready-draft"`), unless turned off in Settings. A review is stored on the server only when the builder creates a client link (consent required, 14 days, deletable); see section 3b | `lib/draft.ts`, `lib/supabase/server.ts` |
| Known limits | Two answers sent to one link at the same moment can overwrite each other; in-memory links (no Supabase keys) vanish on restart; project type is guessed from keyword counts | `shortcut:` comments in `app/api/briefs/[id]/answers/route.ts`, `lib/supabase/server.ts`, `lib/verify/checklist.ts` |
| Health check | `GET /api/health` returns `{ ok: true, status: "healthy", llm: boolean, timestamp }` | `app/api/health/route.ts:3-5` |
