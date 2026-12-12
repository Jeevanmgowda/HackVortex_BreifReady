# BriefReady: Round 2 submission (draft)

Fill every `[ ]` before submitting. Mark a feature Done only if a judge can use it on the live link.

## The problem, in one line
A vague client message ("Build a modern website quickly") hides almost every decision a builder needs. BriefReady shows what was actually said, what is vague and what is missing, using the client's exact words, and drafts the questions to send. It never fills in a detail the client didn't give.

## 1. Link to the working project
[ https://... ]  ·  Try it: click **Try a sample → Very vague**, then **Review request**.

## 2. Source code
[ https://github.com/... ]

## 3. Features completed

| Feature (from Round 1) | Status | Notes |
|---|---|---|
| Paste box, 5,000-char limit, sample requests | [Done / Partial / Not yet] | |
| Rules-only extractor (runs in the browser, no API key) | [ ] | |
| Hybrid mode: LLM extraction + code checks | [ ] | Falls back to rules if the AI fails |
| Three labels with exact quotes | [ ] | |
| Quote check: any quote not found word-for-word in the request is downgraded to Unclear and flagged | [ ] | |
| Vague-word check (25-word list) | [ ] | |
| 10-field checklist merge (anything skipped becomes Missing) | [ ] | |
| Draft brief built only from Confirmed items | [ ] | |
| Clarity Score 0-100 (sum of confirmed field weights) | [ ] | |
| Ranked questions tagged Scope / Cost / Timeline | [ ] | |
| Side-by-side view with evidence highlights | [ ] | |
| Inline edit, Accept / Edit for flagged items | [ ] | |
| Copy as text or Markdown, .md download | [ ] | |
| Local draft save (browser only) | [ ] | Stretch |

## 4. Technology and implementation
- **Frontend:** Next.js + TypeScript, Tailwind, shadcn/ui. Design: Figma file with tokens and 11 screens (all states, desktop + mobile), Swiss-minimal style, WCAG AA colours, Plus Jakarta Sans.
- **API:** `POST /api/review { text, mode }` → items, brief, checklist, questions, clarityScore, modeUsed. Contract in `lib/schema.ts` (Zod).
- **Extraction:** [rules engine (regex for dates, money, page counts + vague-word list)] [+ LLM: model name, structured JSON output].
- **Verification gates (all in code, never left to the LLM):** schema validation → exact-substring quote check → vague-word demotion → checklist merge → brief and Clarity Score assembled in code.
- **Data:** no server storage of client text. Domain data in `data/`: `checklist.website.json` (10 fields with weights and default questions), `lexicon.json`, `samples.json`, `copy.md`.
- **Testing:** 12-request labelled test set in `eval/corpus/` [+ unit tests]. Result: [label accuracy x% on n requests, of which n synthetic].
- **Hosting:** Vercel.

## 5. What changed from the Round 1 proposal, and why
| Change | Why it's the better call |
|---|---|
| Rules-only mode built first, LLM added on top | The core workflow had to run end to end for judges even with no API credits or an outage. The verification gates are the same in both modes. |
| Dropped Upstash rate limiting and Supabase for now | They protect and store things, but don't change what a judge experiences. Client text is still never stored. |
| Survey and interviews replaced by desk research on 17 public job posts | Real data in the time we had: 16 of 17 posts didn't say who supplies content or give design references, none stated revisions, median Clarity 36/100 (`research/findings.md`). |
| Test set is 12 synthetic requests, not 30+ real dual-labelled ones | Enough to check the pipeline end to end; the real benchmark is Round 3 work (below). |
| [Anything else the team changed] | |

## 6. Three major improvements for Round 3
1. **Answer Merge: close the loop.** Paste the client's reply; each "To be confirmed" field fills in with the new quote as evidence, Unclear items resolve, and the Clarity Score rises until the brief is ready to quote. This turns BriefReady from a one-shot checker into the full intake workflow, from first message to agreed brief.
2. **A real, measured benchmark, with the extractor tuned against it.** Collect 50+ real requests (job posts plus requests shared with permission), label each twice, and publish label accuracy, missing-field recall and zero invented quotes. Then tune the prompts, rules and vague-word list against it, with special attention to casual and Indian-English requests.
3. **Project types beyond websites.** Add checklists, weights and question sets for mobile apps, branding and content projects, with automatic project-type detection. The checklist format already supports this.

## 7. My role and the part I built (write this in your own words)
*These two lines print on your certificate, so they must be yours. Draft to rewrite:*
- Role: Team lead, UI/UX design and research.
- What I built: [the Figma design system and all screens, the website-brief checklist and Clarity weights, the vague-word list, the labelled test set, the desk research, and the scope decisions that got a working product shipped in time].
