# Shared Factual Verifier & Regression Report (P3C)

## 1. P3B Weakness Fixes Verified in [atsEngineV3P3C.test.tsx](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/test/atsEngineV3P3C.test.tsx)
- **`p2e_005` (`CAPM` added to DCF/WACC bullet)**: Now **`rejected_unsupported`** (`skill_fabricated` / `unsupported_substitution` — `Financial Modeling` does not imply `CAPM`).
- **`p2e_005` (`Prepared memoranda` -> `Managed M&A execution workflows`)**: Now **`rejected_unsupported`** (`ownership_inflation`).
- **`p2e_021` (`ensuring long-term retention and account growth`)**: Now **`rejected_unsupported`** (`causation_outcome_fabricated`).
- **`p2e_021` (`Salesforce` -> `Salesforce CRM`)**: Now **`verified_wording`** (`parent_category` clarification; false positive resolved).
- **`p2e_017` (`streamlining the lead management process`)**: Now **`rejected_unsupported`** (`causation_outcome_fabricated`).
- **Unsupported `Chartered Accountant (CA)`**: Rejected specifically as `certification_fabricated`.
- **Comma & Indian Numerics (`1,200` vs `1,200+`, `₹1 crore` == `₹100 lakh`)**: Verified mathematically via `extractStructuredMetrics` and `areMetricsMathematicallyEquivalent`.

## 2. Independent 16-Case Factual Verifier Benchmark
Saved in [factual_verifier_benchmark.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P3C_ADVANCED_AI_WRITING_INTELLIGENCE/artifacts/factual_verifier_benchmark.json):
- **Total Cases**: `16` (`12` expected blocked/confirm, `4` expected verified)
- **Confusion Matrix**: `TP = 12`, `FP = 0`, `TN = 4`, `FN = 0`
- **Precision**: **`1.0000`** (`100%`) | **Recall**: **`1.0000`** (`100%`)

## 3. P3B Tailoring Revalidation ([p3b_revalidation_results.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P3C_ADVANCED_AI_WRITING_INTELLIGENCE/artifacts/p3b_revalidation_results.json))
- Revalidated `p2e_005`, `p2e_021`, `p2e_017`, `p2e_001`, `p2e_010` with the upgraded P3C verifier.
- On live AI run `p2e_005`, P3C caught and blocked `2` of `3` live suggestions (`rejected_unsupported`, `verified_wording`, `rejected_unsupported`) that had previously passed in P3B.
