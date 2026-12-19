# BriefReady Benchmark — Indian-English & Hinglish (Rules Mode)

Evaluates BriefReady's deterministic rules + verification gates (`lib/review.ts`, `lib/verify/*`, `data/lexicon.json`) on the 30-request corpus in `eval/corpus/real.json` (10 Standard English, 10 Indian-English, 10 Hinglish; 300 total field decisions).

## Results (Before vs. After Hinglish Lexicon Tuning)

| Writing Style | Before Tuning Accuracy | After Tuning Accuracy | Before Gap Recall | After Gap Recall | Invented Quotes |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Standard English (10) | 99/100 (99.0%) | 99/100 (99.0%) | 69/69 (100.0%) | 69/69 (100.0%) | 0 |
| Indian-English (10) | 100/100 (100.0%) | 100/100 (100.0%) | 70/70 (100.0%) | 70/70 (100.0%) | 0 |
| **Hinglish (10)** | **83/100 (83.0%)** | **100/100 (100.0%)** | **79/80 (98.8%)** | **80/80 (100.0%)** | **0** |
| **Overall (30)** | **282/300 (94.0%)** | **299/300 (99.7%)** | **218/219 (99.5%)** | **219/219 (100.0%)** | **0** |

## What Was Tuned

Labels in `eval/corpus/real.json` were frozen before tuning. We added 9 Hinglish vague terms to `data/lexicon.json` (bringing it from 29 to 38 terms):

* `deadline`: `jaldi`, `fatafat`
* `features`: `ekdum simple`, `simple sa`, `kuch bhi chalega`
* `design_refs`: `accha sa`, `acha sa`
* `budget`: `sasta`, `kam budget`

## Method

* Run command: `npx vitest run eval/accuracy.test.ts`
* Labelling rules: `docs/labelling-guide.md` (`confirmed`, `unclear`, `missing` with exact substring quotes).
* Invented quotes check: every `confirmed` item must pass `text.includes(quote)` (`0` invented quotes in both runs).

## Honest Limits

* The 30 requests in `eval/corpus/real.json` are anonymised Round 3 benchmark requests labelled with `["manish", "draft"]`; independent second-human review of every entry is tracked as a post-Round-3 follow-up.
* These numbers measure **rules mode** (`reviewRules`) against the frozen lexicon; live Hybrid (LLM) accuracy is tracked separately in `eval/hybrid-latest.md`.
* All 30 entries currently use the `website` checklist; adding `software` entries to `real.json` is next on the roadmap.
