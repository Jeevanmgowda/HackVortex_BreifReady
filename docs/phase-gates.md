# Phase-gate sign-off

Sign-off owners: **Jeevan** (team lead) and **Megharaj** (testing).

All evidence below was collected on **2026-12-13** from `main` at commit `a70d0e9`. Re-run the commands to check any line.

The five phases group the work as it was built. The Round 1 plan is not in this repository, so the gate names have not been checked against it yet; map them before signing.

A gate is signed only when every line in it is **Met**. Leave the signature blank if anything is **Open**.

## Gate 1: Research and design

| Check | Evidence | Status |
|---|---|---|
| Desk research on real job posts | `research/findings.md`: 17 posts scored, median Clarity 36/100 (scored before Unclear earned half credit; the labels were not saved, so it is not recomputed) | Met |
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
| AI response time p90 < 8 s | Median 2.8 s, p90 3.6 s, slowest 4.2 s (run of 13 Dec, commit `9d7336d`) | Met |
| Prompt changes logged with results | `eval/prompt-experiments.md` (v1 not measured, v2 and v3 measured) | Met |
| Clarity Score rule tested | Confirmed full weight, Unclear half, Missing 0; Ready to quote needs 80+ and no Unclear item (`tests/unit/brief.test.ts`) | Met |
| Software / web app checklist | Detected from the wording and switchable; same 10 fields, weights sum to 100 (`tests/unit/project-type.test.ts`) | Met |
| Software checklist accuracy measured | No software requests in the test set yet | **Open** |
| Test set is 30+ real requests labelled by two people | Today: 12 synthetic requests labelled by the team | **Open** |

Signed: Jeevan ________ Megharaj ________ Date ________

## Gate 3: Product (brief, questions, Answer Merge)

| Check | Evidence | Status |
|---|---|---|
| End-to-end flow works at desktop and phone sizes | `npx playwright test`: 14 passed (7 tests × 2 sizes), including the software checklist switch and the sample menu staying above the score bar | Met |
| Questions: reorder, edit, Friendly/Formal copy | Covered by the Playwright question test | Met |
| A refresh keeps the review | Covered by the Playwright refresh test and `tests/unit/draft.test.ts` | Met |
| Accessibility: no serious or critical WCAG 2.1 A/AA problems | axe scan in Playwright, before and after a review, both sizes | Met |
| Demo sample is stable with the live AI | "Mostly clear" sample: 100, Ready to quote, in 6 of 6 live runs (13 Dec) | Met |

Signed: Jeevan ________ Megharaj ________ Date ________

## Gate 4: Quality and security

| Check | Evidence | Status |
|---|---|---|
| Lint and typecheck clean | `npm run lint`, `npm run typecheck`: no errors | Met |
| Line coverage of `lib/` ≥ 90% | 95.88% lines, 87.88% branches, 98.11% functions; CI fails below 90% lines | Met |
| No secrets in tracked files or git history | CI secret scan, plus a manual scan of all history: 0 hits | Met |
| No API key in the browser bundle | CI check on `.next/static`: 0 keys or tokens, and no Upstash code; ESLint stops files the page imports from importing Redis code | Met |
| AI client kept out of shared logic and the page | ESLint boundary rules; a probe import fails lint | Met |
| Rate limiting | 10 requests a minute per IP on both API routes, shared through Upstash Redis with a per-instance fallback when the keys are missing (`tests/unit/rate-limit.test.ts`, `tests/unit/ratelimit.test.ts`, `tests/unit/shared-rate-limit.test.ts`). Live test on 13 Dec: refused with 429 after about 10 requests in a minute | Met |
| `main` protected | Pull request required; checks `check` and `e2e` required; no force push or deletion | Met |

Signed: Jeevan ________ Megharaj ________ Date ________

## Gate 5: Deploy and demo

| Check | Evidence | Status |
|---|---|---|
| CI green on `main` | [CI run for a70d0e9](https://github.com/Jeevanmgowda/HackVortex_BreifReady/actions/runs/49107862046): success | Met |
| Live site up | https://hack-vortex-breif-ready.vercel.app returns 200; `/api/health` reports healthy with the AI available | Met |
| Uptime check | `.github/workflows/uptime.yml` is scheduled every 10 minutes, but GitHub ran it only twice in 23 hours (last: 13 Dec 05:17 UTC, success). Scheduled GitHub jobs are best-effort, so this is not real monitoring | **Open** |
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
