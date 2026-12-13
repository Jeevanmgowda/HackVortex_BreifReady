# Phase-gate sign-off

Sign-off owners: **Jeevan** (team lead) and **Megharaj** (testing).

All evidence below was collected on **2026-12-12** from `main` at commit `837b3a1`. Re-run the commands to check any line.

The five phases group the work as it was built. If the Round 1 plan names its gates differently, map them here before signing.

A gate is signed only when every line in it is **Met**. Leave the signature blank if anything is **Open**.

## Gate 1: Research and design

| Check | Evidence | Status |
|---|---|---|
| Desk research on real job posts | `research/findings.md`: 17 posts scored, median Clarity 36/100 | Met |
| Desk-research labels checked by a second person | Not yet done | **Open** |
| Survey (30+ responses) and 5–8 interviews | Scripts ready in `research/kit.md`; not yet run | **Open** |
| Usability test with 5 people (time to questions, 1–5 rating) | Script ready in `research/kit.md`; not yet run | **Open** |
| Figma screens checked against WCAG AA contrast | Not yet done (the live app passes an automated scan; see Gate 3) | **Open** |

Signed: Jeevan ________ Megharaj ________ Date ________

## Gate 2: Review engine (rules, AI, checks)

| Check | Evidence | Status |
|---|---|---|
| Unit tests pass | `npm run test:coverage`: 92 passed in 18 files | Met |
| Rules accuracy ≥ 85% on the test set | `npm run eval`: 117/120 (97.5%) | Met |
| Rules missing-decision recall ≥ 90% | `npm run eval`: 74/74 (100%) | Met |
| AI-path accuracy ≥ 85% | `npm run eval:hybrid` on the live site: 114/120 (95.0%), 12/12 answered by the AI | Met |
| AI-path recall ≥ 90% | 73/74 (98.6%) | Met |
| No invented quotes shown as Confirmed | 0 on both paths | Met |
| AI response time p90 < 8 s | Median 3.0 s, p90 3.6 s, slowest 3.7 s (run of 13 Dec, commit `a4cca17`) | Met |
| Prompt changes logged with results | `eval/prompt-experiments.md` (v1 not measured, v2 and v3 measured) | Met |
| Test set is 30+ real requests labelled by two people | Today: 12 synthetic requests labelled by the team | **Open** |

Signed: Jeevan ________ Megharaj ________ Date ________

## Gate 3: Product (brief, questions, Answer Merge)

| Check | Evidence | Status |
|---|---|---|
| End-to-end flow works at desktop and phone sizes | `npx playwright test`: 10 passed (5 tests × 2 sizes) | Met |
| Questions: reorder, edit, Friendly/Formal copy | Covered by the Playwright question test | Met |
| A refresh keeps the review | Covered by the Playwright refresh test and `tests/unit/draft.test.ts` | Met |
| Accessibility: no serious or critical WCAG 2.1 A/AA problems | axe scan in Playwright, before and after a review, both sizes | Met |

Signed: Jeevan ________ Megharaj ________ Date ________

## Gate 4: Quality and security

| Check | Evidence | Status |
|---|---|---|
| Lint and typecheck clean | `npm run lint`, `npm run typecheck`: no errors | Met |
| Line coverage of `lib/` ≥ 90% | 96.07% lines, 87.77% branches, 97.5% functions; CI fails below 90% lines | Met |
| No secrets in tracked files or git history | CI secret scan, plus a manual scan of all history: 0 hits | Met |
| No API key in the browser bundle | CI check on `.next/static`: 0 hits | Met |
| AI client kept out of shared logic and the page | ESLint boundary rules; a probe import fails lint | Met |
| Rate limiting | 10 requests a minute per IP on both API routes, shared through Upstash Redis with a per-instance fallback (`tests/unit/rate-limit.test.ts`, `tests/unit/shared-rate-limit.test.ts`) | Met |
| `main` protected | Pull request required; checks `check` and `e2e` required; no force push or deletion | Met |

Signed: Jeevan ________ Megharaj ________ Date ________

## Gate 5: Deploy and demo

| Check | Evidence | Status |
|---|---|---|
| CI green on `main` | [CI run for 837b3a1](https://github.com/Jeevanmgowda/HackVortex_BreifReady/actions/runs/48983328306): success | Met |
| Live site up | https://hack-vortex-breif-ready.vercel.app returns 200; `/api/health` reports healthy with the AI available | Met |
| Uptime check | `.github/workflows/uptime.yml` pings `/api/health` every 10 minutes; last run succeeded | Met |
| Demo backups | `npm run demo` local copy and rollback steps in `research/pitch.md` | Met |
| Pitch rehearsed twice with a timer | Not yet done | **Open** |
| Backup video recorded | Not yet done | **Open** |
| Presenting laptop checked the night before (`npm run demo`, one review, one Answer Merge, zoom 125%) | Not yet done | **Open** |

Signed: Jeevan ________ Megharaj ________ Date ________

## How to re-run the evidence

```
npm ci
npm run lint
npm run typecheck
npm run test:coverage
npm run eval
npm run eval:hybrid
npm run build
npx playwright test
```

`npm run eval:hybrid` calls the live site and takes about 90 seconds.
