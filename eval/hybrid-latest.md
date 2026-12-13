# AI-path eval (2026-12-13)

Site: https://hack-vortex-breif-ready.vercel.app · repo commit when run: `a4cca17` · 12 synthetic requests from `eval/corpus/synthetic.json`.
Self-check only: the same team wrote the requests and the labels, and the AI may answer differently on another run.

| Metric | Result | Target |
|---|---|---|
| Answered by the AI (not the rules fallback) | 12/12 | all |
| Label accuracy | 114/120 (95.0%) | ≥ 85% |
| Missing-decision recall | 73/74 (98.6%) | ≥ 90% |
| Invented quotes shown as Confirmed | 0 | 0 |
| Response time, median / p90 / slowest | 3023 ms / 3637 ms / 3736 ms | p90 < 8,000 ms |

Clarity Score per request (Confirmed full weight, Unclear half):

| Request | Score | Band |
|---|---|---|
| req_001 | 23 | Not ready to quote |
| req_002 | 72 | Needs answers |
| req_003 | 68 | Needs answers |
| req_004 | 39 | Not ready to quote |
| req_005 | 28 | Not ready to quote |
| req_006 | 89 | Ready to quote |
| req_007 | 59 | Needs answers |
| req_008 | 31 | Not ready to quote |
| req_009 | 77 | Needs answers |
| req_010 | 17 | Not ready to quote |
| req_011 | 41 | Needs answers |
| req_012 | 60 | Needs answers |

Label mismatches:
- req_001.scope: want confirmed, got unclear
- req_006.features: want missing, got unclear
- req_006.done_criteria: want missing, got unclear
- req_007.content_owner: want unclear, got confirmed
- req_007.deadline: want confirmed, got unclear
- req_009.design_refs: want confirmed, got unclear
