# AI-path eval (2026-12-19)

Site: https://hack-vortex-breif-ready.vercel.app · repo commit when run: `eedbdab` · 30 requests from `eval/corpus/real.json`.
Self-check only: the same team wrote the requests and the labels, and the AI may answer differently on another run.

| Metric | Result | Target |
|---|---|---|
| Answered by the AI (not the rules fallback) | 30/30 | all |
| Label accuracy | 285/300 (95.0%) | ≥ 85% |
| Missing-decision recall | 214/219 (97.7%) | ≥ 90% |
| Invented quotes (Confirmed or Unclear) | 0 | 0 |
| Response time, median / p90 / slowest | 2851 ms / 3454 ms / 14130 ms | p90 < 8,000 ms |

By writing style:

| Style | Label accuracy | Missing-decision recall |
|---|---|---|
| standard_english | 93/100 (93.0%) | 67/69 (97.1%) |
| indian_english | 96/100 (96.0%) | 68/70 (97.1%) |
| hinglish | 96/100 (96.0%) | 79/80 (98.8%) |

Clarity Score per request (Confirmed full weight, Unclear half):

| Request | Score | Band |
|---|---|---|
| real_001 | 56 | Needs answers |
| real_002 | 40 | Needs answers |
| real_003 | 33 | Not ready to quote |
| real_004 | 29 | Not ready to quote |
| real_005 | 50 | Needs answers |
| real_006 | 38 | Not ready to quote |
| real_007 | 47 | Needs answers |
| real_008 | 53 | Needs answers |
| real_009 | 23 | Not ready to quote |
| real_010 | 34 | Not ready to quote |
| real_011 | 57 | Needs answers |
| real_012 | 38 | Not ready to quote |
| real_013 | 27 | Not ready to quote |
| real_014 | 58 | Needs answers |
| real_015 | 34 | Not ready to quote |
| real_016 | 36 | Not ready to quote |
| real_017 | 31 | Not ready to quote |
| real_018 | 44 | Needs answers |
| real_019 | 32 | Not ready to quote |
| real_020 | 35 | Not ready to quote |
| real_021 | 23 | Not ready to quote |
| real_022 | 24 | Not ready to quote |
| real_023 | 24 | Not ready to quote |
| real_024 | 44 | Needs answers |
| real_025 | 35 | Not ready to quote |
| real_026 | 49 | Needs answers |
| real_027 | 28 | Not ready to quote |
| real_028 | 38 | Not ready to quote |
| real_029 | 28 | Not ready to quote |
| real_030 | 61 | Needs answers |

Label mismatches:
- real_002.pages: want missing, got confirmed
- real_003.scope: want confirmed, got unclear
- real_004.scope: want confirmed, got unclear
- real_004.design_refs: want missing, got unclear
- real_007.pages: want missing, got confirmed
- real_009.scope: want confirmed, got unclear
- real_010.scope: want confirmed, got missing
- real_018.pages: want missing, got confirmed
- real_018.content_owner: want missing, got confirmed
- real_018.design_refs: want confirmed, got missing
- real_019.scope: want confirmed, got missing
- real_021.scope: want confirmed, got unclear
- real_024.pages: want missing, got confirmed
- real_029.features: want unclear, got missing
- real_029.design_refs: want missing, got unclear
