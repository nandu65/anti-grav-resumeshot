# Automated Test Results & Limitations (P3B)

## 1. Executed Quality Gates
- **Vitest (`npm.cmd test -- --run`)**: **19/19 test files, 105/105 tests passed** (102 existing P0–P3A tests + 3 new P3B suites in [atsEngineV3P3B.test.tsx](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/test/atsEngineV3P3B.test.tsx)).
- **Deno Edge Function Tests**: `supabase/functions/ats-score-v2/index.test.ts` (`6` handler & concurrency tests).
- **TypeScript (`npx.cmd tsc --noEmit`)**, **Targeted ESLint**, and **Vite Production Build (`npm.cmd run build`)**: Executed in full quality gate run.

## 2. Remaining Infrastructure Limitations (Unchanged from P2E/P3A)
1. **Local Supabase (`supabase start`)**: Still blocked on this Windows host because Docker Desktop requires WSL enabled (`wsl --status` error), and no local PostgreSQL instance is installed. Real PostgreSQL concurrency and `tailored_resume_versions` RLS execution remain verified by SQL review and Deno mocks rather than a live Postgres container.
2. **Production Secrets & Deployment**: Production Supabase secrets were not modified, and production deployment was not executed (`ats_engine_v2` production flag remains disabled).
3. **Validator Calibration Note**: As observed in `p2e_021` of the live 30-case benchmark, parent-category terms (`Salesforce` -> `CRM`) can trigger `related_tool_equated`; deterministic vs AI hallucination prevention is conservative rather than 100% infallible.
