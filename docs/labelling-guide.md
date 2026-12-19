# BriefReady Labelling Guide

One-page guide for labelling the 10 website-brief checklist fields consistently across Standard English, Indian-English, and Hinglish client requests.

## Labels

| Label | Definition | Example (`budget` / `deadline` / `design_refs`) | `quote` rule |
| :--- | :--- | :--- | :--- |
| **`confirmed`** | Stated plainly with enough detail to quote or schedule (exact deliverable, number, named feature, calendar date, or money figure). | `"budget is Rs 25,000"` or `"live by 15 February"` | Exact substring copied character-for-character from `text`. |
| **`unclear`** | Mentioned, but too vague or subjective to quote (e.g. `"modern"`, `"asap"`, `"jaldi"`, `"sasta"`, `"ekdum simple"`, `"some pages"`). | `"design accha sa chahiye"` or `"need it jaldi"` | Exact substring copied character-for-character from `text`. |
| **`missing`** | Not mentioned anywhere in the request. | *(no mention of hosting or revisions)* | Always `null`. |

## Quick Rules

1. **Exact quotes only:** Every `confirmed` or `unclear` quote must pass `text.includes(quote)`. Never paraphrase or fix spelling.
2. **Do not infer:** A request for a `"bakery website"` confirms `scope`, **not** `pages`, `features`, or `hosting`.
3. **Hinglish & Indian-English:** Treat vague Hinglish phrases the same as English ones:
   * `jaldi`, `fatafat`, `asap` → `deadline: unclear`
   * `sasta`, `kam budget`, `not much` → `budget: unclear`
   * `accha sa`, `acha sa`, `modern`, `clean` → `design_refs: unclear`
   * `ekdum simple`, `simple sa`, `kuch bhi chalega` → `features: unclear`
4. **Conflict resolution:** Two labellers label each request independently. Any disagreement is settled by a third reviewer, and both labeller names are recorded in the `labellers` array.
5. **Privacy:** Strip all client names, phone numbers, and email addresses before adding any request to `eval/corpus/real.json`.
