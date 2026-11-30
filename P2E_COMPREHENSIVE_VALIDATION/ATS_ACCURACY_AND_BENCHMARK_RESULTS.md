# ATS Accuracy & Benchmark Results (P2E)

## 1. Frozen 100-Pair Benchmark Regression Audit
Inspecting [benchmarkDataset.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/__benchmarks__/benchmarkDataset.ts) revealed:
- **Unique scenarios**: Only **10** base templates repeated 10× (`90` near-duplicate copies differing only in city string and `<!-- variant N -->`).
- **Split overlap**: **100%** overlap between `dev` (`70`) and `eval` (`30`).
- **Why `90/100` shifted to `80/100`**: Because each scenario is multiplied 10×:
  - `missing_mandatory` (`10` pairs): Scores `0/100` (accurately reflecting 0/3 mandatory matches), below the arbitrary `{ min: 10, max: 55 }` band (failed in both P2B and P2D).
  - `career_switcher` (`10` pairs): Scores `87/100` vs `{ min: 45, max: 85 }`, driven by partial credit on `Supply Chain Management` + `MBA` + `Microsoft Excel`.
- Frozen dataset weights and expected bands were preserved **unchanged** (`80/100` vs V1 `70/100`).

## 2. New 312-Pair Distinct Benchmark ([comprehensiveBenchmark300.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/__benchmarks__/comprehensiveBenchmark300.ts))
- **Provenance**: **Synthetic author-labeled** (`annotationSource: "synthetic_author_labeled"`), **not** independently human-reviewed.
- **Splits**: Strictly disjoint `dev` (`104`), `validation` (`104`), `held_out_eval` (`104`) — `0` shared JDs or base personas across splits.
- **Aggregate Requirement-Level Metrics** (from [benchmark_312_metrics.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P2E_COMPREHENSIVE_VALIDATION/artifacts/benchmark_312_metrics.json), `337` checked requirements):
  - **Confusion Matrix**: `TP = 138`, `FP = 0`, `TN = 166`, `FN = 33`
  - **Precision**: `1.0000` (`100.0%`)
  - **Recall**: `0.8070` (`80.7%`)
  - **F1 Score**: `0.8932` (`89.3%`)
  - **False Positive Rate**: `0.0000` (`0.0%`)
  - **False Negative Rate**: `0.1930` (`19.3%`)
  - **Mandatory Eligibility Accuracy**: `88.78%` (`277/312`)

## 3. Score Separation by Career Level
| Career Level | Pairs | Elig. Accuracy | Strong Avg | Weak Avg | Unrelated Avg |
|---|---:|---:|---:|---:|---:|
| Experienced | 160 | 88.8% | 83.8 | 17.9 | 11.5 |
| Career Switcher | 28 | 85.7% | 81.4 | 17.0 | 10.0 |
| Fresher | 56 | 89.3% | 87.9 | 36.9 | 21.0 |
| Manager / Executive | 52 | 88.5% | 82.2 | 26.5 | 21.7 |
| Internship | 16 | 93.8% | 92.3 | 26.5 | 22.8 |

## 4. Failure Analysis & Edge-Case Verification
- **False Negatives (`33/171`)**: Multi-word unfamiliar domain phrases (e.g., `Operations Management`, `Vendor Management`, `LBO Modeling`, `Board Reporting`) outside the curated 117-skill taxonomy fall back to token/contextual overlap rather than `direct_match` when phrased alongside other terms.
- **Skill-Specific Duration vs Total Tenure**: Verified `4 yrs QA + 1 yr Python` (`60` mos total, `12` mos Python) against `5+ years of Python experience` classifies as `partially_matched` rather than `direct_match`.
- **Acronym Disambiguation**: Verified `IFC` in Revit/BIM context does not match `Internal Financial Controls (IFC)` in finance/audit JDs.
- Raw predictions saved in [benchmark_312_predictions.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P2E_COMPREHENSIVE_VALIDATION/artifacts/benchmark_312_predictions.json).
