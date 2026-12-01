# AI Benchmark & Accuracy Results (P3A)

Evaluated on the **312 genuinely distinct** resume/JD pairs ([comprehensiveBenchmark300.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/__benchmarks__/comprehensiveBenchmark300.ts)) across strictly disjoint `dev` (`104`), `validation` (`104`), and `held_out_eval` (`104`) splits (`synthetic_author_labeled`, not independently human-reviewed).

## 1. Comparative Benchmark Results
Saved in [p3a_comparative_benchmark_312.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P3A_ADVANCED_AI_INTELLIGENCE/artifacts/p3a_comparative_benchmark_312.json):

| Metric | P2E Deterministic 2.1.0 | P3A Deterministic Core |
|---|---:|---:|
| True Positives (TP) | 138 | 138 |
| False Positives (FP) | 0 | 0 |
| True Negatives (TN) | 166 | 166 |
| False Negatives (FN) | 33 | 33 |
| Precision | 1.0000 | 1.0000 |
| Recall | 0.8070 | 0.8070 |
| F1 Score | 0.8932 | 0.8932 |
| Mandatory Eligibility Accuracy | 88.78% | 88.78% |

## 2. Hybrid AI-Enriched Grounding Verification ([atsEngineV3P3A.test.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/test/atsEngineV3P3A.test.ts))
- **Mocked Hybrid Provider Test**: Verified that grounded AI claim (`Developed DCF valuation models...` -> `Financial Modeling`) is `accepted`, hallucinated claim (`Fabricated Python experience...` with `0.99` confidence) is `rejected` (`Python` remains `missing_evidence` with `0` score boost), and related tool (`Tally ERP` -> `SAP FICO`) is `downgraded_to_uncertain`.
- **Live Gemini Comparison**: **Blocked** (no `GEMINI_API_KEY`, `GOOGLE_API_KEY`, or `LOVABLE_API_KEY` configured in local environment).
