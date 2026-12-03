# Real-World Document Parsing Benchmark (P3F)

## 1. Baseline vs. Post-Optimization Across 117 Real PDFs
| Metric | Pre-Optimization Baseline | Post-Optimization (P3F) | Change |
|---|---:|---:|---:|
| Readable PDFs | 117 / 117 | 117 / 117 | — |
| Resumes with `0` Education entries | 38 | 31 | `-7` (`-18.4%`) |
| `MISSING_CORE_SECTIONS` flags | 42 | 36 | `-6` (`-14.3%`) |
| Resumes with `0` Work/Intern entries | 13 | 12 | `-1` (`-7.7%`) |
| ATS Readiness Score (Min / Max / Avg) | `71 / 95 / 87.52` | `73 / 95 / 88.06` | `+0.54` avg |
| Held-Out Split (22 PDFs) Avg Readiness | — | `87.82` | Verified |

## 2. Root Causes Identified
- **Spaced-out PDF headings**: Real PDFs frequently exported headings with inter-letter spacing (`E D U C A T I O N`, `P R O J E C T S`, `W O R K  E X P E R I E N C E`), causing `sectionBlocks` to classify them as `custom:*` instead of canonical sections. Fixed in [resumeExtractor.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/extraction/resumeExtractor.ts).
- **Table & Date Flags**: `107/117` PDFs triggered `COMPLEX_TABLES_DETECTED` (campus education tables) and `86/117` triggered `DATE_FORMAT_INCONSISTENCY` — confirming ATS Readiness genuinely differentiates real PDFs (`73–95`), though table-flag calibration remains a future P4 tuning candidate.
