# AI-path eval (2026-12-12)

Site: https://hack-vortex-breif-ready.vercel.app · repo commit when run: `997a86c` · 12 synthetic requests from `eval/corpus/synthetic.json`.
Self-check only: the same team wrote the requests and the labels, and the AI may answer differently on another run.

| Metric | Result | Target |
|---|---|---|
| Answered by the AI (not the rules fallback) | 12/12 | all |
| Label accuracy | 113/120 (94.2%) | ≥ 85% |
| Missing-decision recall | 73/75 (97.3%) | ≥ 90% |
| Invented quotes shown as Confirmed | 0 | 0 |
| Response time, median / p90 / slowest | 2887 ms / 4003 ms / 13561 ms | p90 < 8,000 ms |

Label mismatches:
- req_001.scope: want confirmed, got unclear
- req_004.pages: want missing, got unclear
- req_006.features: want missing, got confirmed
- req_006.done_criteria: want missing, got unclear
- req_007.content_owner: want unclear, got confirmed
- req_007.deadline: want confirmed, got unclear
- req_010.scope: want confirmed, got unclear
