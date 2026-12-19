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

"Before" is the code at commit `e0d9e6a`. "After" is this branch. Two changes sit between them:

* PR #77 added rules for Hinglish deadlines and budgets (`lib/rules/extractor.ts`): "next week tak", "kal tak", "15 tareekh tak", "2 hafte mein", "20 hazar", "1.5 lakh" and similar.
* Hinglish vague words were added to `data/lexicon.json`, which now has 40 terms:
  * `deadline`: `jaldi`, `fatafat`
  * `features`: `ekdum simple`, `simple sa`, `kuch bhi chalega`
  * `design_refs`: `accha sa`, `acha sa`
  * `budget`: `sasta`, `kam budget`, `thoda kam`, `kitna lagega`

## Method

* Run command: `npx vitest run eval/accuracy.test.ts`
* Labelling rules: `docs/labelling-guide.md` (`confirmed`, `unclear`, `missing` with exact substring quotes).
* Invented quotes check: every `confirmed` or `unclear` quote must pass `text.includes(quote)` (`0` invented quotes in both runs).
* To reproduce "before": `git checkout e0d9e6a -- lib/rules/extractor.ts data/lexicon.json`, run the command, then `git checkout HEAD -- lib/rules/extractor.ts data/lexicon.json`.

## Honest Limits

* **Source.** The 30 requests are marked `anonymised-intake`, with no link or permission note for each one. Until each source is recorded, treat them as written by the team in the style of real requests, not as collected requests.
* **One labeller.** Every entry lists `["manish", "draft"]`. Only one person has labelled them so far. Each request still needs a second, independent labeller, as `docs/labelling-guide.md` requires.
* **Not held out.** The Hinglish words were chosen while looking at these same requests, so the "after" numbers show the fix works on them. They don't show how it does on new messages. A fresh held-out set would measure that.
* **Rules mode only.** Hybrid (AI) accuracy is tracked separately in `eval/hybrid-latest.md`.
* **Websites only.** All 30 entries use the `website` checklist. `software` entries are next.
