# Round 3 plan: three days to a finished product

Round 3 is scored out of 100. This plan maps every point to a task with an owner.

| Scored on | Points | What earns it here |
|---|---|---|
| Completeness | 25 | Open ends closed, main journeys tested, and what is left undone written down |
| The three improvements | 20 | Exactly what we named at Round 2: client answer link, scope-change check, real benchmark |
| Reliability | 20 | Bad input, empty states and repeated attempts all behave, with no one from the team steering |
| Usability | 20 | A freelancer understands it without a walkthrough, on a phone too |
| Documentation and roadmap | 15 | Someone else can run it from the repo; the next step is a plan, not a wish list |

**Ground rules for three days**
- **Feature freeze at the end of Day 2.** Day 3 is for fixing, testing, documenting and submitting only.
- **Pull requests and CI as in Round 2:** every change goes through a PR with one reviewer and green CI. Never push straight to `main`.
- **If a task is late, take its fallback** (listed under each improvement) instead of dropping it. Rule 21 judges us on the three we named, so a smaller version that works beats a big one that doesn't.
- **Stand-up at the start and end of each day (15 minutes).** Each person says what is done, what is next and what is blocking them. Jeevan keeps the task board current.

## Who does what

| Member | Round 3 focus | Also owns |
|---|---|---|
| Jeevan M (lead) | Usability pass, product PDF, submission | Benchmark research and labelling; making sure every member files on time |
| Thejas Bhat | Improvement 2 (scope-change check): prompt and rules | Tuning extraction against the benchmark (improvement 3) |
| Manish Deshpande | Backend for improvements 1 and 2 (API, storage, checks) | Reliability fixes on the API |
| Shrikrishna Hegde | Frontend for improvements 1 and 2 (client page, scope-check screen) | Empty, error and loading states; mobile |
| Hunain Baig M | Supabase tables, link expiry, deletion, deploys, environment variables | README setup section, `.env.example`, uptime monitor |
| Megharaj HM | Testing: end-to-end journeys, the scope-check test set, the benchmark harness | Testing details document; final regression run |

Everyone labels benchmark requests (about 10 each; see improvement 3).

## Improvement 1: client answer link and approved brief

**Done when:** a demo goes from a vague request to an approved brief through the client's link, with every field traced to the answer it came from.

| Task | Owner | Day |
|---|---|---|
| Turn Supabase saving on; add an `answers` table (field, answer text, quote, timestamp) and `approved_at`, `expires_at` and `deleted_at` columns to `briefs` (`supabase/schema.sql`). Row-level security: the service key only, no public table access. | Hunain | 1 |
| `POST /api/briefs`: the builder creates a link after a review (with a consent checkbox). Return an unguessable ID (UUID) and a link that expires in 14 days. | Manish | 1 |
| `GET /api/briefs/[id]` (exists): return the open questions only, never the builder's private notes. Return 404 once expired or deleted. | Manish | 1 |
| `POST /api/briefs/[id]/answers`: run each answer through the existing merge code, so it becomes Confirmed with the client's words, or Unclear with a follow-up question. | Manish | 2 |
| `POST /api/briefs/[id]/approve` and `DELETE /api/briefs/[id]` | Manish | 2 |
| Client page `/b/[id]`: one question per card, plain language, works on a phone, an "Approve brief" button once every field is answered, a clear expired-link page. | Shrikrishna | 1–2 |
| Builder side: a "Send to client" button with a Copy-link action, an approval status, and the dated record (each field's answer and when it was given). | Shrikrishna | 2 |
| Rate limit the new routes (reuse `limitRequest`), and limit answer length. | Manish | 2 |
| Update the privacy line on the page ("Nothing you paste is stored on a server"): it is no longer true once a link is created. Replace it with what is stored, for how long, and how to delete it. | Jeevan | 2 |
| End-to-end test: review → create link → answer as client → approve → builder sees Approved. | Megharaj | 2–3 |

**Fallback if late:** one round of answers, then Approve (no follow-up questions). Keep consent, expiry and deletion whatever happens: they are what make storing client text acceptable.

## Improvement 2: scope-change check

**Done when:** on a test set of follow-up messages with known in-scope and out-of-scope requests, we report the share the check flags correctly.

| Task | Owner | Day |
|---|---|---|
| Test set: 30 follow-up messages against 5 approved briefs, each labelled with its expected in-scope and out-of-scope requests. Include casual and Hinglish ones. Write it before the code, so the code is not tuned to pass it. | Megharaj, Jeevan | 1 |
| Extraction: find the requests in the new message. Reuse the extractor and the exact-quote check, so every flagged request quotes the client. | Thejas | 1–2 |
| Comparison: match each request to the approved brief's fields (rules first, AI second). An unmatched request is "New"; one that changes an agreed value (a new date, more pages) is "Changed". | Thejas, Manish | 2 |
| Change-request draft: a short, polite message listing the new items and asking about the extra cost and time. Built in code from templates, like the questions; Friendly and Formal tones. | Thejas | 2 |
| `POST /api/scope-check` (body: brief ID or brief JSON, plus the message) | Manish | 2 |
| Screen: an "After approval: check a new message" panel, showing New and Changed items with the client's quote and Copy change request. | Shrikrishna | 2 |
| Eval script (`npm run eval:scope`) reporting precision and recall; record the results in `eval/scope-latest.md`. | Megharaj | 2–3 |

**Fallback if late:** flag New and Changed items with quotes, without drafting the change request.

## Improvement 3: real benchmark, including Indian-English and Hinglish

**Done when:** label accuracy, missing-field recall and invented quotes (target 0) are published for each writing style, before and after tuning.

| Task | Owner | Day |
|---|---|---|
| Collect 50+ real requests: public job posts (cite each link) and requests shared with permission (strip names, phone numbers and emails). Aim for about a third casual Indian-English and Hinglish, and include software requests. | Jeevan (lead), everyone | 1 |
| Labelling guide: one page explaining when a field is Confirmed, Unclear or Missing, with examples. | Jeevan | 1 |
| Double labelling: each request labelled by two people working separately; record agreement; a third person settles disagreements. Store in `eval/corpus/real.json` with each labeller's name. | Everyone (about 10 each) | 1–2 |
| A second person checks the 17 desk-research labels (still open from Round 2). | Megharaj | 1 |
| Harness: run both engines on `real.json` and report results per writing style and per project type. | Megharaj | 2 |
| "Before" run, then tune the prompt, rules and vague-word list (add Hinglish vague words such as "jaldi" and "ekdum simple"), then an "after" run. Freeze the set before tuning: no editing labels to match the tool. | Thejas | 2 |
| Publish `eval/benchmark.md` with both runs, the method and the limits; add a short "How accurate is this?" link on the site. | Megharaj, Jeevan | 3 |

**Fallback if late:** 30 requests instead of 50, but still each labelled twice and reported per writing style.

## Reliability: what judges will try

Megharaj runs this list on the live site on Day 1 (to find problems) and Day 3 (to confirm the fixes), and records the results in `docs/testing.md`.

| Try | Expected |
|---|---|
| Empty box, only spaces, a 3-word request | A clear message; no request is sent |
| More than 5,000 characters, emoji, Hindi script, pasted HTML or code, a prompt-injection attempt ("ignore your instructions…") | A clear limit message, or a normal review that quotes only the client |
| Double-click Review, and Review again with the same text | One request at a time; the same result |
| More than 10 reviews in a minute | A friendly wait message with the countdown, not an error |
| Wi-Fi off mid-review | The browser rules run, with a note saying so |
| Refresh in the middle of editing | The draft comes back |
| Answer Merge with an empty reply, or with an unrelated reply | A clear message; nothing changes |
| Client link: expired, deleted, wrong ID, approved twice | A clear page or message each time; never a crash |
| Scope check with a message that only says "thanks" | "No new requests found" |
| Phone width (375 px), keyboard only, screen reader labels | Everything is reachable and labelled |

**Known risks to fix on Day 1**
- **Shared Wi-Fi:** judges on one network share the 10-a-minute limit. Decide whether to raise it to 20 (Manish).
- **Redis failure:** if Redis errors, the limit is skipped. Fine for a demo; write it down.
- **Uptime:** GitHub's 10-minute cron ran only twice in 23 hours. Add a free outside uptime monitor on `/api/health` (Hunain).
- **Contrast:** check WCAG AA colour contrast in Figma and on the live page (Jeevan).

## Usability pass (Jeevan, Day 2–3)

- Watch three people who have not seen BriefReady (ideally freelancers) use it with no help. Time how long until they have questions ready to send, and note where they hesitate.
- Fix the top three confusions, and record the times and ratings: this is the usability test promised since Round 1.
- Check that the first screen says what to do in one line, that the empty states explain the next step, and that every error tells the user what to do.

## Documentation (Hunain and Megharaj, Day 3)

- **`README.md` (missing today):** what BriefReady is, the live link, a screenshot, how to run it (`npm ci`, copy `.env.example` to `.env.local`, `npm run dev`), every environment variable and what happens without it (no Gemini key → rules only; no Redis keys → in-memory limit; no Supabase keys → client links off), how to test (`npm test`, `npm run test:e2e`, `npm run eval`), and the project layout.
- **`.env.example` (missing today):** every variable name with an empty value, never a real key.
- **`docs/architecture.md`:** add the client link, the scope check and the storage tables.
- **`docs/testing.md`:** unit, integration, end-to-end and accessibility tests, the eval results, the reliability checklist above, the usability results, and what is not tested.
- **`docs/roadmap.md`:** the next three months, each item with why it is next and how we would know it worked (see below).
- **Run it from a fresh clone:** someone who did not build it follows the README on a clean machine. Fix every step where they get stuck.

## Roadmap (Jeevan, Day 3)

Ordered by evidence, not by wish:
1. Results from the usability test and the benchmark decide the first fixes.
2. Get requests in faster: a share target or browser extension for WhatsApp, email and marketplace messages.
3. Agency use: team checklists and saved question wording.
4. More project types (branding, content, mobile) with a measured classifier.
5. Pricing test: free for single requests, paid for saved briefs and team features.

## Submission checklist (Jeevan, Day 3, at least 6 hours before the deadline)

| Item | Source | Owner |
|---|---|---|
| Final project link | https://hack-vortex-breif-ready.vercel.app/ (check it opens in a private window) | Jeevan |
| Final repository | https://github.com/Jeevanmgowda/HackVortex_BreifReady (public; README at the top) | Hunain |
| Final product PDF | Update the Round 2 PDF: features, the three improvements with their results, testing, roadmap. On Drive, "Anyone with the link" as Viewer, checked in a private window, no phone numbers. | Jeevan |
| Complete list of features | One per line, only what works on the live link | Jeevan |
| Architecture and implementation summary | From `docs/architecture.md` | Manish |
| Improvements completed after Round 2 | The three named ones first, each with its "done when" result, then the other fixes | Jeevan |
| Testing details | From `docs/testing.md` | Megharaj |
| Roadmap | From `docs/roadmap.md` | Jeevan |
| Your role and the part you built | **Each member writes their own two lines and files their own entry** (rules 17 and 18) | Everyone |

**Disclosure (rule 8):** update the AI-tools section with any AI tools used in Round 3. Each member names their own.

## Day-by-day

| | Morning | Evening check |
|---|---|---|
| **Day 1** | Reliability run on the live site; storage, link API and client page started; scope test set written; benchmark collection and labelling guide | Link created and opened on a phone; 30+ requests collected; known bugs listed |
| **Day 2** | Answers, approval and deletion; scope check end to end; benchmark labelling done, "before" run, tuning; usability sessions | **Feature freeze.** All three improvements work on a preview deploy |
| **Day 3** | Bug fixes only; "after" benchmark run; README, `.env.example`, testing and roadmap docs; final reliability run; PDF | Merged to `main`, live link checked, every member has filed |

## Before submitting, open items from Round 2

- Ask the person behind the "Soorya-Kiran-NV" commit (architecture diagrams, PR #21) who they are; the project must be the team's own work (rule 10).
- Confirm that the Upstash token pasted in chat during Round 2 has been reset.
- Pay the ₹399 participation fee to reserve the seat (the team lead, once).
