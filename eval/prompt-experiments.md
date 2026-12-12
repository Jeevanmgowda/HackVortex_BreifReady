# Prompt experiments

One row per change to `lib/llm/prompt.ts` (or the model), with the AI-path result from `npm run eval:hybrid` on the 12-request test set. Add a row every time the prompt or model changes.

Earlier versions weren't measured when they were made, so they have no numbers. Nothing below is back-filled.

| Version | Commit | Date | Change | Label accuracy | Recall | Invented | p90 |
|---|---|---|---|---|---|---|---|
| v1 | `ded5e99` | 2026-12-12 | First Gemini prompt: rules, 10 checklist fields, client text inside `<request>` tags | not measured | not measured | not measured | not measured |
| v2 | `85f458d` | 2026-12-12 | Escape `<request>` / `</request>` inside the client's text (prompt-injection guard) | 113/120 (94.2%) | 73/75 (97.3%) | 0 | 4.0 s |
| v3 | `531f707` | 2026-12-12 | A page count given as a range ("4-5 pages") is confirmed; test-set label for req_003 changed to match | 114/120 (95.0%) | 73/74 (98.6%) | 0 | 3.1 s |

Each row was measured against the live site running that commit. The latest full output is in `eval/hybrid-latest.md`. The AI can answer differently from run to run, so small changes between rows may be noise.

These are self-checks: the same team wrote the requests and the labels. A real benchmark needs requests from outside the team.
