# Automated Test Results & Limitations (P3A)

## 1. Executed Quality Gates
- **Vitest (`npm.cmd test -- --run`)**: **18/18 test files passed, 102/102 tests passed** (97 existing P0–P2E tests + 5 new P3A tests in [atsEngineV3P3A.test.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/test/atsEngineV3P3A.test.ts)).
- **Deno Edge Function Suite**: `supabase/functions/ats-score-v2/index.test.ts` (6 handler & concurrency tests).
- **TypeScript (`npx.cmd tsc --noEmit`)**, **Targeted ESLint**, and **Vite Production Build (`npm.cmd run build`)**: Executed in full quality gate run.

## 2. Unresolved Infrastructure Blockers (Carried from P2E)
1. **Live Gemini Credentials**: `GEMINI_API_KEY`, `GOOGLE_API_KEY`, and `LOVABLE_API_KEY` are absent from `.env` and environment variables; live LLM latency, token counts, and real-model F1 on held-out pairs require authorized credentials.
2. **Local Supabase (`supabase start`)**: Docker Desktop cannot start on this Windows host because WSL is not enabled (`wsl --status` error), and no local PostgreSQL instance is installed. Live PostgreSQL concurrency and RLS testing remain blocked pending a Docker/WSL-enabled or staging Supabase environment.
3. **Production Deployment**: Intentionally not executed; `ats_engine_v2` production flag remains disabled.
