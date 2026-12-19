# Scope-change check: latest results

Round 3, improvement 2. Run with `npm run eval:scope` (rules only, no API key, under a second).

**Test set:** `eval/corpus/scope.json`: 30 follow-up messages against 5 approved briefs (3 websites, 2 software), labelled with the New and Changed requests in each. 15 are in standard English, 8 in casual Indian English and 7 in Hinglish. The labelling rules are at the top of the file. The set was written before the check's code and has not been edited since.

**Caution:** the same person wrote the labels and the check, so this is a self-check, not an independent benchmark. A second team member should label the 30 messages separately, and the results should be re-run on their labels. The check's word lists ("aage", "kam", "bhi", "chahiye", "koi change nahi") were also written after reading these messages, so the figures below are an upper bound. For an honest number, a teammate should write 10 to 15 new follow-ups the code author hasn't seen, and report those results separately.

## Results (first run, 19 Dec 2026)

| Writing style | Messages | Messages fully right | Precision | Recall |
|---|---|---|---|---|
| all | 30 | 90.0% | 95.0% | 86.4% |
| standard | 15 | 93.3% | 100.0% | 91.7% |
| casual | 8 | 87.5% | 80.0% | 80.0% |
| hinglish | 7 | 85.7% | 100.0% | 80.0% |

Invented quotes: **0**. Every flag quotes the client's exact words from the message.

- **Precision:** of the flags raised, the share that match a labelled request.
- **Recall:** of the labelled requests, the share that were flagged.
- **Messages fully right:** no flag missed and no extra flag.

A flag matches a label of the same kind (New or Changed) and field. A flag under "Other request" matches any field of the same kind.

## After the first run

Tested on chit-chat outside the set: "Thanks, I'll also send the logo tomorrow", "Photos bhi bhej diye" and "Also, great work on the brief!" were all flagged as Other requests. An Other request now also needs a word that asks for something (add, include, need, want, can you, please, make, chahiye, karna hai). Re-run on the same 30 messages, with the labels unchanged: **the same results as the table above**. Those three lines are now unit tests in `tests/unit/scope-check.test.ts`.

## Misses

- s03 (casual): "we need 2 more pages for catering and franchise" was flagged as an Other request, New. The label is Pages, Changed: the rules don't read "2 more pages" as a page count.
- s29 (Hinglish): "Launch 10 June se 25 June kar do" was not flagged. The rules don't recognise "se … kar do" as a date change.
- s30 (standard): "add 2 more pages … and move the launch to 30 June" got one Other request, Changed, instead of two flags (Pages and Deadline), because one sentence gives one flag.

## How it works

`lib/scopeCheck.ts` reads the new message with the same rules extractor as a review, then compares each field it finds with the approved brief:

- A field the brief never confirmed is **New**.
- **Features:** a feature word that isn't in the agreed features, or "also / add / bhi / chahiye" next to a feature, is **New**.
- **Pages, budget, deadline, revisions:** numbers and months are compared, so "Rs 25,000" equals "25k" and "two" equals "2". A different value is **Changed**.
- **Other fields:** different wording is **Changed**.
- A sentence with no checklist field that asks to add something ("also", "add", "one more", "bhi", "chahiye") is an **Other request, New**, but only if it also asks for something ("add", "need", "can you", "please", "chahiye"). This keeps "I'll also send the logo" from being flagged. One that asks to change something ("instead", "push", "move", "aage", "kam") is an **Other request, Changed**. "No change" and "koi change nahi" are never flagged.

## Change request

For the flags it raises, the check also drafts a short, polite reply that lists each request in the client's words (and what was agreed, for a change) and asks about the extra cost and time. It is built in code from templates, in Friendly and Formal tones, with **Copy change request** (`changeRequest` in `lib/scopeCheck.ts`).

## Known limits

- Rules only. The plan's AI step for requests the rules miss is not built.
- Scope ("the website", "the app") is not compared, because follow-ups name the project all the time.
- One flag per field, and one per sentence for Other requests.
- Changes written in Hinglish word order ("10 June se 25 June kar do") are missed unless they use a word like "aage" or "kam".
