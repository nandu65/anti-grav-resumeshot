# Benchmark Results (100 Synthetic Pairs: 70 Dev + 30 Eval)

**Dataset**: `src/lib/ats-engine-v2/__benchmarks__/benchmarkDataset.ts`  
**Execution Command**: `npx.cmd tsx` & `npx.cmd vitest run src/test/atsEngineV2.test.ts`

## Overall Accuracy vs Expected Score Bands

| Metric | Engine 1.0 (`computeAtsScore`) | Engine 2.0 (`runAtsEngineV2`) | Delta |
| :--- | :---: | :---: | :---: |
| **Total Band Accuracy (100 pairs)** | **70 / 100 (70.0%)** | **90 / 100 (90.0%)** | **+20.0%** |
| Development Split (70 pairs) | 49 / 70 (70.0%) | 63 / 70 (90.0%) | +20.0% |
| Held-out Evaluation Split (30 pairs) | 21 / 30 (70.0%) | 27 / 30 (90.0%) | +20.0% |
| Avg Deterministic Latency | < 1 ms | **2.59 ms** | +2 ms |

## Per-Category Breakdown (10 pairs per category)

| Category | Expected Band | Engine 1.0 Score | Engine 1.0 In-Band | Engine 2.0 Score | Engine 2.0 In-Band |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `strong_match` | 75–100 | 76 | 10/10 | **89** | **10/10** |
| `synonym_match` | 70–100 | 58 | 0/10 | **93** | **10/10** |
| `related_non_equivalent` | 0–55 | 19 | 10/10 | **48** | **10/10** |
| `negated_aspirational` | 0–40 | 35 | 10/10 | **0** | **10/10** |
| `keyword_stuffing` | 15–60 | 48 | 10/10 | **22** | **10/10** |
| `short_token_collision` | 0–35 | 36 | 0/10 | **23** | **10/10** |
| `missing_mandatory` | 10–55 | 27 | 10/10 | **0** | **0/10** |
| `fresh_graduate` | 70–100 | 53 | 0/10 | **75** | **10/10** |
| `career_switcher` | 45–85 | 68 | 10/10 | **83** | **10/10** |
| `unrelated` | 0–28 | 16 | 10/10 | **25** | **10/10** |

**Key Observation**: Engine 2.0 achieved 100% accuracy on 9 of 10 categories, eliminating Engine 1.0's failures on synonyms (`FP&A`, `MS Excel`), short-token collisions (`C`, `Go`, `R`, `Java` vs `JavaScript`), and fresh graduate profiles. On `missing_mandatory`, Engine 2.0 scored `0` because the candidate lacked both mandatory healthcare credentials (`RN license`, `HIPAA cert`) and had no direct title/skill overlap with the compliance officer JD.
