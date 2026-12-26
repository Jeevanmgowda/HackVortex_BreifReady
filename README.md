# BriefReady

Turn a client message into a brief you can check against the original wording. BriefReady quotes the evidence for each requirement and flags details that still need an answer.

[Try BriefReady](https://hack-vortex-breif-ready.vercel.app/) · [Local setup](#run-it-locally) · [Meet the team](#team) · [Send feedback](https://github.com/Jeevanmgowda/HackVortex_BreifReady/issues)

## Try a sample

Choose **Review the vague one** without signing in. Compare the highlighted phrases with the checklist, then open the follow-up questions. For example, “I need a website soon” names the deliverable but leaves the deadline open. Ask for a date before adding one to the brief.

The app can run locally with the built-in rules engine and no API keys. With Gemini configured, it checks proposed answers against the original message. Use fictional requests in public issue reports.

## Features

**Review a request**
- Paste a client message, tap a sample card, or share one from WhatsApp (see below). The text box has a character counter and a Clear button.
- Each of 10 checklist fields comes back Confirmed, Unclear or Missing, with the client's exact words. Separate checklists for websites and for software or web apps.
- The Clarity Score (0 to 100) is shown as a ring with a band: Not ready to quote, Needs answers, or Ready to quote.
- Quotes are highlighted in the original message. Hover a card to find its quote.
- Requirement cards expand to show the reason and the question to ask. You can edit, delete, accept or add an item.
- Reads Indian English and Hinglish: deadlines like "next week tak" and "2 hafte mein", amounts like "20 hazar" and "1.5 lakh", and vague words like "jaldi", "sasta" and "ekdum simple".
- Works without an AI key: if Gemini is down or slow, the built-in rules give the same kind of result, and the page says so.

**Ask the client**
- Questions ranked by impact (missing fields first), each marked High, Medium or Low. Reorder, edit, copy or remove a question, or restore the originals.
- Three message tones: Friendly, Formal and WhatsApp.
- Paste the client's reply and the brief updates, using the client's own words.
- **Client link:** the client answers one question per card on their own page, then approves the brief. Links expire after 14 days, and either side can delete the brief.
- Share the link on WhatsApp in one tap.

**After approval**
- **Scope check:** paste the client's next message and BriefReady flags each new or changed request, quoting the client, then drafts a change request.

**Export**
- Copy the brief, questions or checklist. Download Markdown, or save the brief as a PDF.

**Settings and privacy**
- Dark, light or match-device theme, default message tone, and whether to keep the last request in this browser. One button clears everything saved on the device.
- Emails and phone numbers are masked before the text reaches the AI. Client text is not logged.
- Installs as an app. On Android, share a WhatsApp message to BriefReady and it opens with the text filled in. The message is sent in the request body, never in the URL.
- Keyboard and screen-reader friendly. The end-to-end tests run an accessibility scan in both themes.

## Run it locally

You need Node.js 22 or newer (CI uses 22) and npm.

```bash
git clone https://github.com/Jeevanmgowda/HackVortex_BreifReady.git
cd HackVortex_BreifReady
npm ci
cp .env.example .env.local   # optional: the app runs without any keys
npm run dev
```

Open http://localhost:3000.

With no keys at all, everything works using the built-in rules engine instead of the AI. To see the production build locally, run `npm run demo` (build, then serve on port 3000).

## Environment variables

All are optional. Put them in `.env.local`, which git ignores.

| Variable | What it does | Without it |
|---|---|---|
| `GEMINI_API_KEY` | Google Gemini key for the AI review | Every review uses the rules engine, and the page says so |
| `GEMINI_MODEL`, `GEMINI_BACKUP_MODEL` | Main and backup model names | The code defaults (the live site sets `gemini-3.5-flash-lite` and `gemini-3.1-flash-lite`) |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL`, `KV_REST_API_TOKEN`) | Rate limit shared across server instances (10 reviews a minute per IP) | Each server instance keeps its own in-memory limit |
| `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Client links are stored in Supabase. Run `supabase/schema.sql` in the Supabase SQL editor first | In development, links are kept in memory until the server restarts. In production, client links are switched off |

## Test it

| Command | What it runs |
|---|---|
| `npm run lint` | ESLint, including the rules that keep the AI and Redis clients out of browser code |
| `npm run typecheck` | TypeScript |
| `npm test` | Unit and integration tests (Vitest) |
| `npm run test:coverage` | The same, with line coverage of `lib/` (CI fails below 90%) |
| `npx playwright install chromium`, then `npm run test:e2e` | End-to-end tests at desktop and phone sizes, with an axe accessibility scan. Starts its own server on port 3100 (set `E2E_PORT` to change it) with the AI turned off |
| `npm run eval` | Rules engine accuracy on the 12 synthetic requests and on the 30-request benchmark (`eval/corpus/real.json`), by writing style. Results and limits in [eval/benchmark.md](eval/benchmark.md) |
| `npm run eval:scope` | Scope-change check on 30 labelled follow-up messages (`eval/corpus/scope.json`); results in `eval/scope-latest.md` |
| `npm run eval:hybrid` | AI-path accuracy against the live site; `BASE_URL=http://localhost:3000 npm run eval:hybrid` runs it against your local server |
| `CORPUS=real npm run eval:hybrid` | The same on the 30-request benchmark, by writing style (`eval/hybrid-real-latest.md`) |
| `node eval/live-reliability.mjs [url]` | The reliability checklist (bad input, client link, scope check, rate limit) against the live site or a URL you give. Creates one client link and deletes it |
| `node eval/labels.mjs sheet <name>`, then `agree corpus eval/labels/<name>.csv` | A blank labelling sheet for a second labeller, then agreement and Cohen's kappa against the current labels |

CI (`.github/workflows/ci.yml`) runs lint, typecheck, coverage, build and the end-to-end tests on every pull request.

## How it works

1. The page sends the request to `POST /api/review`. The server checks the size and the rate limit, and masks emails and phone numbers.
2. The request's wording picks a website or a software / web app checklist (10 fields each, in `data/`).
3. Gemini proposes items as JSON. If it fails or takes over 15 seconds, the server retries once on the backup model, then falls back to the rules engine.
4. Code checks every item: schema (Zod), exact-quote match, vague words, and any skipped field added as Missing.
5. Code builds the brief (from Confirmed items only), the questions and the Clarity Score.

`POST /api/merge` does the same for a client's reply pasted by the builder.

**Client link.** From the Questions tab the builder ticks a consent box and creates a link (`POST /api/briefs`, valid 14 days). The client opens `/b/[id]`, answers one question per card (`POST /api/briefs/[id]/answers`) and approves the brief (`POST /api/briefs/[id]/approve`). Each answer enters the brief as the client's own words; vague answers and "not sure yet" come back as follow-up questions. Either side can delete the brief (`DELETE /api/briefs/[id]`), and expired links are deleted.

**Scope check.** Once the client approves, the builder pastes the client's next message under **After approval: check a new message** (`POST /api/scope-check`). The rules compare it with the approved brief and flag each request as **New** or **Changed**, quoting the client, then draft a change request (Friendly or Formal) asking about the extra cost and time. If the client approved another way, the same check runs against the reviewed brief from the Questions tab. Nothing is stored. Only the server reads the table, using the service-role key.

The app also has `GET /api/health`, which reports whether the app and the AI are up. If the server can't be reached, the same rules and checks run in the browser. More detail is in [docs/architecture.md](docs/architecture.md).

## Project layout

| Path | Contents |
|---|---|
| `app/` | The builder's page (`page.tsx`), the client's page (`b/[id]`) and the API routes (`api/review`, `api/merge`, `api/health`, `api/briefs`, `api/scope-check`) |
| `lib/` | Shared logic that runs on the server and in the browser: rules extractor, verification checks, brief and score, merge, redaction, rate limit |
| `lib/llm/` | Gemini client and prompt (server only) |
| `data/` | Checklists, vague-word list, sample requests and page copy |
| `tests/`, `e2e/` | Vitest tests and Playwright tests |
| `eval/` | Labelled test requests, eval scripts and the latest results |
| `research/` | Desk research on 17 public job posts |
| `supabase/` | Database schema |
| `docs/` | Architecture, testing, roadmap, phase gates and the Round 3 plan |
| `submission/` | Hackathon submission text |

## Roadmap

Next: make the benchmark and scope-check numbers independent (sources, a second labeller, a held-out set, software requests), then run the usability test with 5 freelancers. After that: client link notifications, faster intake from email and marketplaces, agency features, more project types and accounts. Each item, why it is next and how we will know it worked: [docs/roadmap.md](docs/roadmap.md).

Testing details and the latest results: [docs/testing.md](docs/testing.md).

## Team

Built during the hackathon by Jeevan M (team lead, UI/UX and research), Thejas Bhat (AI/ML), Manish Deshpande (backend), Shrikrishna Hegde (frontend), Hunain Baig M (database and DevOps) and Megharaj HM (system design, testing and integration).
