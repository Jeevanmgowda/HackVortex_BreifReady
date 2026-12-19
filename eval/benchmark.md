# BriefReady Benchmark — Indian-English & Hinglish (Rules Mode)

Evaluates BriefReady's deterministic rules + verification gates (`lib/review.ts`, `lib/verify/*`, `data/lexicon.json`) on the 30-request corpus in `eval/corpus/real.json` (10 Standard English, 10 Indian-English, 10 Hinglish; 300 total field decisions).

## Results (Before vs. After Hinglish Lexicon Tuning)

| Writing Style | Before Tuning Accuracy | After Tuning Accuracy | Before Gap Recall | After Gap Recall | Invented Quotes |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Standard English (10) | 99/100 (99.0%) | 99/100 (99.0%) | 69/69 (100.0%) | 69/69 (100.0%) | 0 |
| Indian-English (10) | 100/100 (100.0%) | 100/100 (100.0%) | 70/70 (100.0%) | 70/70 (100.0%) | 0 |
| **Hinglish (10)** | **83/100 (83.0%)** | **100/100 (100.0%)** | **79/80 (98.8%)** | **80/80 (100.0%)** | **0** |
| **Overall (30)** | **282/300 (94.0%)** | **299/300 (99.7%)** | **218/219 (99.5%)** | **219/219 (100.0%)** | **0** |

## AI path (Hybrid) on the same 30 requests

Run on the live site on 2026-12-19 (`CORPUS=real npm run eval:hybrid`, full output in [hybrid-real-latest.md](hybrid-real-latest.md)). All 30 were answered by the AI, not the rules fallback.

| Writing Style | Label Accuracy | Gap Recall |
| :--- | :---: | :---: |
| Standard English (10) | 93/100 (93.0%) | 67/69 (97.1%) |
| Indian-English (10) | 96/100 (96.0%) | 68/70 (97.1%) |
| Hinglish (10) | 96/100 (96.0%) | 79/80 (98.8%) |
| **Overall (30)** | **285/300 (95.0%)** | **214/219 (97.7%)** |

Invented quotes: 0. Median response 2.9 s, p90 3.5 s. The most common miss is `scope`: the AI marks a plain "website for my shop" as Unclear or Missing where the labels say Confirmed. The AI can answer differently on another run.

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

## Gaps and How to Close Them

`npm run eval` prints a status line, so progress is visible on every run. Today it reads "Sources cited: 0/30; labelled by two people: 0/30".

| Gap | Status | How to close it |
| :--- | :--- | :--- |
| **Sources** | 0/30 cited | Set each entry's `source` to the job-post link, or to `shared-with-permission` for a message a client shared. Remove any request you can't source, or move it to `synthetic.json`. |
| **Second labeller** | 0/30 | Run `node eval/labels.mjs sheet <name>`. The second person fills the `label` column in `eval/labels/<name>.csv` alone, without opening `real.json`. Then run `node eval/labels.mjs agree corpus eval/labels/<name>.csv`. This prints agreement, Cohen's kappa, and the disagreements for a third person to settle. Record both names in `labellers`, and drop `draft`. |
| **Held-out set** | 0 requests | Add new requests, including Hinglish ones nobody has looked at while tuning, with `"heldOut": true`. Label them before running anything. Never change the rules because of them before reporting. `npm run eval` reports them as their own group. |
| **Software requests** | 0/30 | Add entries with `"projectType": "software"`, labelled with the software checklist fields. Results show up under `Type: software`. |
| **AI path** | Done, above | Re-run `CORPUS=real npm run eval:hybrid` after every change to the set. |

## Honest Limits

* **Source.** The 30 requests are marked `anonymised-intake`, with no link or permission note for each one. Until each source is recorded, treat them as written by the team in the style of real requests, not as collected requests.
* **One labeller.** Every entry lists `["manish", "draft"]`. Only one person has labelled them so far.
* **Not held out.** The Hinglish words were chosen while looking at these same requests, so the "after" numbers show the fix works on them, not how it does on new messages.
* **Websites only.** All 30 entries use the `website` checklist.
