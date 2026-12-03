# Engine Optimization & Regression Report (P3F)

## 1. Root Causes Corrected on Development & Validation Splits
1. **Spaced-Out PDF Headings** (`src/lib/ats-engine-v2/extraction/resumeExtractor.ts`): Collapsed inter-letter spacing (`E D U C A T I O N`, `P R O J E C T S`, `W O R K  E X P E R I E N C E`) before section matching.
2. **Career Intelligence Ranking** (`occupationalKnowledge.ts`, `careerIntelligenceEngine.ts`): Added `occ_frontend_engineer` and downweighted generic cross-domain skills (`Microsoft Excel`, `Reporting`, `Communication`, `Stakeholder Management` at `0.4x` vs `1.5x` domain competencies).

## 2. Measured Before vs. After Optimization (117 Real PDFs)
- `zeroEdu`: `38` -> `31` (`-18.4%`)
- `MISSING_CORE_SECTIONS`: `42` -> `36` (`-14.3%`)
- `zeroWork`: `13` -> `12` (`-7.7%`)
- `atsReadiness` average: `87.52` -> `88.06` (`held_out_test` 22 PDFs: `87.82`)
- **Regression Suite**: All `3` new regression tests in `src/test/atsEngineV3P3F.test.tsx` and all `118` prior Vitest tests pass (`121/121`).
