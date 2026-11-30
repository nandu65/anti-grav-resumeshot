# Files Changed and Database Migrations

## 1. New ATS Engine 2.0 Core Modules (`src/lib/ats-engine-v2/`)
- `types/canonical.ts`, `types/diagnostics.ts`, `types/jobDescription.ts`, `types/analysis.ts`, `types/index.ts`
- `parsing/documentParser.ts`
- `diagnostics/documentDiagnostics.ts`
- `extraction/dateParser.ts`, `extraction/resumeExtractor.ts`, `extraction/jdExtractor.ts`
- `skills/taxonomy.ts`, `skills/skillNormalizer.ts`, `skills/matchingEngine.ts`
- `experience/experienceAnalyzer.ts`
- `writing/writingAnalyzer.ts`
- `scoring/scoringConfig.ts`, `scoring/jobCompatibilityScorer.ts`, `scoring/atsReadinessScorer.ts`, `scoring/recruiterQualityScorer.ts`
- `recommendations/recommendationEngine.ts`
- `caching/analysisCache.ts`
- `security/inputSanitizer.ts`
- `engine.ts`, `index.ts`
- `__benchmarks__/benchmarkDataset.ts`

## 2. Tests & Backend Integration
- `src/test/atsEngineV2.test.ts` — Unit, integration, binary PDF/DOCX, and 100-pair benchmark tests.
- `supabase/functions/ats-score-v2/index.ts` — Versioned Edge Function with JWT auth, pre-quota payload validation, and atomic `consume_scan`.
- `supabase/migrations/20261130190000_ats_engine_v2_versioning.sql` — Non-destructive migration adding `engine_version` and `v2_scores` to `public.optimizations` and seeding the `ats_engine_v2` feature flag (`enabled = false`, `rollout_percent = 0`).

## 3. Preserved Existing Components
- All 29 resume templates, `src/lib/atsScore.ts` (v1), authentication, Razorpay billing, scan limits, and P0/P1 security migrations remain untouched.
