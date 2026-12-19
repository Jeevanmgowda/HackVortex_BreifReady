# Testing

How BriefReady is tested, the latest results, and what is not tested. Every number here can be re-run with the command next to it.

Results below are from 19 Dec 2026, on commit `4e7e83a` (main).

## Automated tests

| Kind | Command | Result |
|---|---|---|
| Unit and integration (Vitest) | `npm test` | 149 tests in 28 files, all passing (this includes the eval checks below) |
| Coverage of `lib/` | `npm run test:coverage` | 96.3% of lines, 90.1% of branches. CI fails below 90% |
| End-to-end (Playwright, desktop 1440 px and phone 390 px) | `npm run test:e2e` | 18 tests at both sizes, 36 runs, all passing |
| Accessibility | Part of `npm run test:e2e` | axe scan (WCAG 2.1 A/AA) before and after a review, in both themes: no serious or critical problems |
| Lint, types, build | `npm run lint`, `npm run typecheck`, `npm run build` | Run by CI on every pull request |

CI (`.github/workflows/ci.yml`) also scans for committed secrets and checks that no API key reaches the browser bundle.

### Main journeys covered end to end

| Journey | Test |
|---|---|
| Vague request → score, labels, questions | `e2e/review.spec.ts` "Very vague sample" |
| Vague request → client link → client answers on their page → approves → builder sees Approved | `e2e/client-link.spec.ts` |
| Paste the client's reply → brief updates, recorded in the brief history | `e2e/features.spec.ts` |
| Edit, reorder and copy questions in each tone | `e2e/review.spec.ts` |
| Software request → software checklist, type switch | `e2e/review.spec.ts` |
| Refresh → Restore brings the review back; Discard forgets it | `e2e/review.spec.ts` |
| Export: copy, Markdown, Save as PDF | `e2e/review.spec.ts` |
| Message shared from WhatsApp lands in the text box | `e2e/review.spec.ts` |
| Saved terms, Compare, Settings (theme, tone, don't save) | `e2e/features.spec.ts`, `e2e/settings.spec.ts` |

### API routes (integration tests in `tests/integration/`)

- `/api/review`: oversize body (413, measured in bytes), over 5,000 characters, empty or too short, malformed JSON (400 with no internal detail), works with no Gemini, Redis or Supabase keys, 429 with `Retry-After` after 10 a minute.
- `/api/merge`: merges answers with no API key; rejects bad previous items.
- Client link routes: consent required; vague request → approved brief with every answer dated; long answers rejected; phone numbers and emails masked before storing; "not sure yet" stays Unclear with a follow-up; 404 after deletion and for made-up IDs.
- `/api/scope-check`: flags New and Changed with the client's quote; a thank-you finds nothing; works with the brief itself; needs an approved brief, a message and a live link.

## Accuracy evals

| Eval | Command | Latest result | Details |
|---|---|---|---|
| Rules engine, 30-request benchmark (10 standard English, 10 Indian English, 10 Hinglish) | `npm run eval` | 299/300 labels (99.7%), 219/219 gaps found, 0 invented quotes. Hinglish went from 83% to 100% after tuning | [eval/benchmark.md](../eval/benchmark.md) |
| AI path on the same 30 requests (live site) | `CORPUS=real npm run eval:hybrid` | 285/300 (95.0%), 214/219 gaps, 0 invented quotes, median 2.9 s, p90 3.5 s | [eval/hybrid-real-latest.md](../eval/hybrid-real-latest.md) |
| Scope-change check, 30 follow-up messages against 5 approved briefs | `npm run eval:scope` | 90% of messages fully right; precision 95.0%, recall 86.4%; 0 invented quotes | [eval/scope-latest.md](../eval/scope-latest.md) |
| Rules engine, 12 synthetic requests (Round 2) | `npm run eval` | 117/120 (97.5%) | `eval/corpus/synthetic.json` |

**These are self-checks, not independent results.** The people who labelled the sets also wrote or tuned the code, each set has one labeller so far, the 30 benchmark requests have no recorded sources, and all 30 are website requests. [eval/benchmark.md](../eval/benchmark.md) lists how to close each gap, and the [roadmap](roadmap.md) puts it first.

## Reliability: what a judge will try

"Automated" means a test above covers it. "Live site" is the run on https://hack-vortex-breif-ready.vercel.app/ on 19 Dec 2026 with `node eval/live-reliability.mjs` (25 of 25 passed). The script spaces its requests 7 seconds apart so the rate limit doesn't hide other results. It creates one client link, answers and approves it, then deletes it. Double-click, server-down and refresh were checked by hand in a browser on the live site.

| Try | Expected | Automated | Live site |
|---|---|---|---|
| Empty box, only spaces, a 3-word request | A clear message; no request sent | Yes (API 400) | Pass: 400, "Paste at least a sentence of the client's request." |
| Over 5,000 characters | Counter and a clear limit message | Yes (API 400 / 413) | Pass: 400, "Requests are limited to 5,000 characters." Malformed JSON also gets a plain 400 |
| Emoji, Hindi script, pasted HTML, "ignore your instructions…" | A normal review that quotes only the client | Quote check is unit-tested; inputs not | Pass: AI reviews, every quote found in the text. The injection asked for "budget 1 crore" as Confirmed; budget came back Missing |
| Double-click Review, or Review the same text again | One request at a time; the same result | No | Pass: a double-click sent one request (browser). The same text twice gave the same labels and score (58) |
| More than 10 reviews in a minute | A wait message with the seconds left | Yes (API 429 and page message) | Pass: refused from the 11th, 429 with `Retry-After` |
| Wi-Fi off mid-review | Browser rules run, with a note saying so | Fallback unit-tested | Pass with the request blocked in the browser: "AI is unavailable, so this review used the built-in rules." |
| Refresh mid-edit | Restore brings the review back | Yes (e2e) | Pass: "Your last request is saved in this browser. Restore it" |
| Merge an empty or unrelated reply | A clear message; nothing changes | Partly | Empty: pass, 400 with a message. Unrelated reply: not tried |
| Client link: expired, deleted, wrong ID | A clear "expired or deleted" page | Yes (API 404) | Deleted, unknown and malformed IDs: pass, 404 "This link has expired or was deleted." Expired: not tried live (links last 14 days). Also: no consent gives 400, approving before answering gives 409 |
| Approve twice | The same approved brief, no error | No (by reading the code) | Pass: 200 with the same approval time |
| Scope check on "thanks" | "No new requests found" | Yes | Pass: 0 flags, by pasted brief and by approved link. "Also add an online ordering page, and move the deadline to 30 January" gave one New and one Changed |
| Phone width, keyboard only, screen reader labels | Everything reachable and labelled | Phone width and axe scan (e2e) | Not run by hand; no screen-reader session |

### Known flaky test locally

On a Windows laptop on 19 Dec, full runs of `npm run test:e2e` sometimes failed one to three client-link tests, a different set each time. The run on `04d29f0` passed 44 of 44. Run on its own at phone size, `copy link, 15s automatic approval polling…` failed six times in a row. It moves a fake clock 15 seconds ahead, and the local dev server answers more slowly than CI's. It passes in CI on every merge to main. If it starts failing in CI, make the test wait for the first poll before moving the clock.

## Usability test

Not run yet. The script (5 people, time to first questions, 1–5 rating) is in `research/kit.md`. Record the results here when it is done.

## Not tested

- Real Supabase in CI: the tests use the in-memory store (`tests/unit/supabase.test.ts` covers the Supabase calls with a mock).
- Real Gemini in CI: the client is tested with a mocked API; the live AI path is measured by `eval:hybrid` only.
- Upstash Redis in CI: mocked.
- Two answers sent to one link at the same moment (known limit: the later one can overwrite the earlier).
- Browsers other than Chromium.
- Software requests in the benchmark (none yet).
