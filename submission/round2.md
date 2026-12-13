# BriefReady: Round 2 submission (draft)

Fill every `[ ]` before submitting. Mark a feature Done only if a judge can use it on the live link.

## The problem, in one line
A vague client message ("Build a modern website quickly") hides almost every decision a builder needs. BriefReady shows what was actually said, what is vague and what is missing, using the client's exact words, and drafts the questions to send. It never fills in a detail the client didn't give.

## 1. Link to the working project
https://hack-vortex-breif-ready.vercel.app/  ·  Try it: click **Try a sample → Very vague**, then **Review request**.

## 2. Source code
https://github.com/Jeevanmgowda/HackVortex_BreifReady

## 3. Features completed

| Feature (from Round 1) | Status | Notes |
|---|---|---|
| Paste box, 5,000-char limit, sample requests | Done | 3 samples in **Try a sample**; too-short and too-long requests get a clear error |
| Rules extractor (no API key needed) | Done | `lib/rules/extractor.ts`; the fallback whenever the AI is unavailable, on the server or, if the server can't be reached, in the browser |
| LLM extraction + code checks (one mode) | Done | Google Gemini (`lib/llm/client.ts`, prompt in `lib/llm/prompt.ts`) proposes items from the redacted text, then the same code checks run on every item. Without `GEMINI_API_KEY`, or if Gemini fails, the rules take over and the page says so |
| Three labels with exact quotes | Done | Every quote is checked to appear word-for-word in the request |
| Quote check: any quote not found word-for-word in the request is downgraded to Unclear and flagged | Done | Unit-tested with an invented quote; matters most once the LLM is connected |
| Vague-word check (29-word list) | Done | `data/lexicon.json`; 4 words added after the test-set review |
| 10-field checklist merge (anything skipped becomes Missing) | Done | |
| Website and software / web app checklists | Done | Detected from the request's wording, shown as "Checked as", and switchable. The software checklist asks about screens and modules, integrations, data, infrastructure and acceptance criteria instead of website pages and hosting (`data/checklist.software.json`) |
| Draft brief built only from Confirmed items | Done | Everything else reads *To be confirmed*, with the client's vague words shown as a note |
| Clarity Score 0-100 (full weight for Confirmed fields, half for Unclear) | Done | Unclear earns half credit because the client said something that only needs pinning down; "Ready to quote" also needs no Unclear items left. With the rules, the Very vague sample scores 21/100 (10 under the Round 1 confirmed-only rule); Gemini is stricter and scores it lower |
| Ranked questions tagged Scope / Cost / Timeline | Done | Up to 8, highest-weight field first; vague items quote the client's word back. Move a question up or down, edit its wording, and copy in a Friendly or Formal tone (the tone changes the opening and closing lines only) |
| Side-by-side view with evidence highlights | Done | Confirmed quotes in green, Unclear in amber; stacks on mobile |
| Inline edit, Accept / Edit for flagged items | Done | Edit, Accept, change the label, add or delete an item; the score, brief, checklist and questions update at once |
| Answer Merge (paste the client's reply) | Done | On the **Questions** tab: answered fields move to Confirmed with the reply's exact words, a changed answer is flagged Unclear, and the score updates. Uses `POST /api/merge`, with a browser-side rules merge if the API can't be reached |
| Rate limiting | Done | 10 requests a minute per IP on both API routes, shared across all server instances through Upstash Redis (only a hashed IP, kept for two minutes), then a clear "try again in N seconds" message. If the Redis keys are missing it uses a per-instance limit instead; if Redis is down or slow, the request is let through rather than blocked |
| Copy as text or Markdown, .md download | Done | Copy brief / questions / checklist, Download .md |
| Local draft save (browser only) | Done | Stretch goal; saved in localStorage only. Keeps the text, answers, ticks and the last review, so a refresh loses nothing; older saved formats are migrated (`lib/draft.ts`) |
| Guided first screen and score summary | Done | 3-step guide with a one-click example; Clarity score card with Confirmed / Unclear / Missing counts; highlight legend; Copy questions button |

## 4. Technology and implementation
- **Frontend:** Next.js 16 + TypeScript, Tailwind CSS 4, Lucide icons as inline SVG. Design: Figma file with tokens and 11 screens (all states, desktop + mobile), Swiss-minimal style, WCAG AA colours, Plus Jakarta Sans.
- **API:** `POST /api/review { text, mode }` → items, brief, checklist, questions, clarityScore, modeUsed. Contract in `lib/schema.ts` (Zod).
- **Extraction:** rules engine in `lib/rules/extractor.ts`: ordered regex rules per field (dates, amounts in Rs/INR/$, page counts and lists, features, content owner, hosting, revisions), each returning an exact quote. The Gemini extractor feeds the same `finalize()` checks.
- **Verification gates (all in code, never left to the LLM):** schema validation → exact-substring quote check → vague-word demotion → checklist merge → brief and Clarity Score assembled in code.
- **Data:** the live site stores no client text on the server. The code can save reviews to Supabase (see section 5), but that is switched off on the live site. Domain data in `data/`: `checklist.website.json` and `checklist.software.json` (10 fields each, with weights and default questions), `lexicon.json`, `samples.json`, `copy.md`.
- **Testing:** 12-request labelled test set in `eval/corpus/` plus 92 Vitest tests in 18 files with 96% line coverage of `lib/` (`npm run test:coverage`; CI fails below 90%) and 7 Playwright end-to-end tests run at desktop and phone sizes (`npm run test:e2e`), including an axe accessibility scan (WCAG 2.1 A/AA) that finds no serious or critical problems. The Gemini client is unit-tested with a mocked API. CI also scans for committed secrets and checks no API key reaches the browser bundle, and ESLint blocks the shared logic and the page from importing the AI client. Rules mode labels 117 of 120 fields as expected (97.5%) on 12 synthetic requests, and flags all 74 of the hand-labelled gaps (missing-decision recall 100%). The AI path, run against the live site (`npm run eval:hybrid`, results in `eval/hybrid-latest.md`), labels 114 of 120 as expected (95.0%), flags 73 of 74 gaps (98.6%), shows no invented quotes as Confirmed, and answers in 2.8 s median and 3.6 s at the 90th percentile (an earlier run had one 13.6 s outlier). With Unclear at half credit, the AI's scores on the 12 requests range from 17 to 89; none is Ready to quote, because every request scoring 80+ still has an Unclear item. Prompt changes and their results are logged in `eval/prompt-experiments.md`. The same people wrote the rules and the labels, so this is a self-check, not real-world accuracy; a real benchmark is Round 3 work.
- **Hosting:** Vercel.

### Tools, templates and AI used (disclosure)
- **AI coding assistant: Claude Code (Anthropic).** Jeevan used it to build the rules extractor and connect it to the shared pipeline, resolve merges, polish the UI, add the security fixes and tests, and write PR descriptions. It also built the software / web app checklist, the Clarity Score changes (half credit for Unclear; Ready to quote needs no Unclear items), the rate-limit fixes, and the AI-path eval runs and phase-gate sheet. 66 of the 152 commits on `main` on 13 Dec carry a Claude Code co-author line. It also drafted the research summary, the test-set labels and this document, and made edits to the Figma file through the Figma connector. The team reviewed everything it produced, and it all passes `npm test`.
- **AI model inside the app: Google Gemini** (`@google/genai`). The live site uses `gemini-3.5-flash-lite` (set by `GEMINI_MODEL`), and if Google reports it busy or it takes over 15 seconds, retries once on `gemini-3.1-flash-lite` (`GEMINI_BACKUP_MODEL`); the code default without those settings is `gemini-3.8-flash`. If Gemini is unavailable, the built-in rules run instead, with no AI.
- **GitHub Copilot coding agent:** opened draft pull requests to fix CI checks (PRs #9 and #17, both reviewed and merged by Jeevan; #12–#15 were closed without merging).
- **Other AI tools used by teammates:** [each member: name the AI tools you used and what for, or write "none"].
- **Starter code:** the standard `create-next-app` scaffold for Next.js 16. No code written before the event; the empty Dec 10 commit only created the repository.
- **Templates added, then removed:** on Dec 12 we added an agent-workspace template (GSD / Ralph Loop prompts and validation scripts for AI agents) and generated output from Graphify (a code-map tool). Neither was ever part of the app. Graphify output and most of the template were removed; three GSD planning notes (`.gsd/ROADMAP.md`, `SPEC.md`, `STATE.md`) came back with the frontend branch (PR #10) and were deleted afterwards, because they described a version of the UI that is not the one on the live site. The commit history shows all of it.
- **Open-source libraries:** Next.js, React, Tailwind CSS, Zod, Vitest, Playwright and axe-core (`@axe-core/playwright`, for the accessibility scan), Google Gen AI SDK (`@google/genai`), Upstash Redis and Ratelimit clients (`@upstash/redis`, `@upstash/ratelimit`), Supabase client (`@supabase/supabase-js`), Lucide icon shapes (copied into the code as SVG paths, ISC License); Plus Jakarta Sans font (SIL Open Font License).
- **Data:** the 12-request test set is synthetic, written by the team with AI help. The desk research reviews 17 public Freelancer.com posts, cited by link. An AI agent labelled them, and no person has checked those labels yet (`research/findings.md`).

## 5. What changed from the Round 1 proposal, and why
| Change | Why it's the better call |
|---|---|
| Rules-only mode built first, LLM added on top | The core workflow had to run end to end for judges even with no API credits or an outage. The verification gates are the same for both extractors. |
| Hybrid / Rules only switch removed; one mode with automatic fallback | Users shouldn't have to choose an engine. The AI runs by default, and the rules take over on their own (with a note on screen) if it's unavailable. |
| Google Gemini instead of the Anthropic (Claude) API in the Round 1 plan | Gemini has a free tier, so the live app costs the team nothing to run. The code checks are the same whichever model suggests the items. |
| Supabase saving built but switched off on the live site | The code saves each review to Supabase (the request with emails and phone numbers removed, plus the result) and `GET /api/briefs/[id]` returns a saved review to anyone with its ID, but only when Supabase keys are set. The live site has no Supabase keys, so nothing about a request is stored on the server today. The rate limit uses Upstash Redis as planned, storing only a hashed IP count for two minutes. |
| Survey and interviews replaced by desk research on 17 public job posts | Real data in the time we had: 16 of 17 posts didn't say who supplies content or give design references, none stated revisions, median Clarity 36/100 (`research/findings.md`). |
| Test set is 12 synthetic requests, not 30+ real dual-labelled ones | Enough to check the pipeline end to end; the real benchmark is Round 3 work (below). |
| No shadcn/ui; plain Tailwind with tokens from the design | Fewer dependencies for a single page; colours and spacing come straight from the Figma tokens. |
| Answer Merge built in Round 2 instead of Round 3 | It was our first Round 3 idea, but it closes the loop the product is for: paste the client's reply and the brief fills in with their exact words. A first version is live; in Round 3 the client answers through a link instead (below). |

## 6. Three major improvements for Round 3
Round 2 ends with a reviewed request and a list of questions. In Round 3 the brief goes as far as the client approving it, stays in force once work starts, and is tested on the kind of messages our users actually receive.

1. **Client answer link and approved brief.** The builder sends the client one link. The client answers the ranked questions on that page; each answer enters the brief as the client's own quote, and follow-up questions appear until every field is answered. The client then clicks **Approve brief**, and both sides keep a dated record of who said what. Saving needs the client's consent, links expire, and either side can delete the brief. *Done when:* a demo goes from a vague request to an approved brief through the client's link, with every field traced to the message it came from. *Leads (Round 1 roles):* Shrikrishna (page), Manish (API), Hunain (storage and deploy).
2. **Scope-change check.** After the brief is approved, paste any later client message ("can you also add online booking?"). BriefReady compares it with the approved brief, flags each request the brief does not cover, quotes the client, and drafts a short change request asking about the extra cost and time. *Done when:* on a test set of follow-up messages with known in-scope and out-of-scope requests, we report the share the check flags correctly. *Leads:* Thejas (AI), Manish (checks).
3. **Real benchmark, including Indian-English and Hinglish.** 50+ real requests (public job posts plus requests shared with permission), each labelled by two people, with a fair share written the way clients here write ("need website for my shop, budget 15k, urgent"), including mixed Hindi and English. We tune the prompt, rules and vague-word list against it. *Done when:* label accuracy, missing-field recall and invented quotes (target 0) are published for each writing style, before and after tuning. *Leads:* Megharaj (test harness), Jeevan (research); every member labels.

Each one extends working code: the client link reuses Answer Merge and the saving code (Supabase and `GET /api/briefs/[id]`, built and switched off today), the scope check reuses the extraction, quote check and merge steps, and the benchmark reuses `npm run eval` and `npm run eval:hybrid`. If time runs short, the scope check flags out-of-scope requests without drafting the change request, and the client link supports one round of answers before approval; the benchmark stays whole.

## Team
Team details must match our Round 1 submission (rule 19). Each member fills in their own role and part, in their own words, and files their own entry for this round (rules 17 and 18).

| Member | Role | Part they built |
|---|---|---|
| Jeevan M | Team lead, UI/UX design and research | See section 7 |
| Manish | [role] | [part they built] |
| Shrikrishna Hegde | [role] | [part they built] |
| Thejas Bhat | [role] | [part they built] |
| Megharaj | [role] | [part they built] |
| Hunain Baig M | [role] | [part they built] |

## 7. My role and the part I built
*These two lines print on your certificate.*
- Role: Team lead, UI/UX design and research.
- What I built: I led the team and designed BriefReady end to end: the Figma screens and design system, the 10-field website checklist and Clarity Score weights, and the vague-word list. Using Claude Code, I built the rules extractor and the shared review pipeline, added Answer Merge, rate limiting and the security fixes, and set up the tests and CI that keep the live app working.
