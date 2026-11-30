# Live Backend, Security & Quota Concurrency Tests (P2E)

## 1. Local Supabase Infrastructure Blocker
- `npx supabase` (`3.4.0`) is installed, **but** Docker Desktop could not start on this Windows host because Windows Subsystem for Linux (WSL) is not enabled (`wsl --status`: *"WSL1 is not supported with your current machine configuration. Please enable the 'Windows Subsystem for Linux' optional component"*), and no local PostgreSQL/Supabase instance is installed.
- Production databases were not touched, and `ats_engine_v2` remains disabled in production.

## 2. Atomic Database Idempotency & Concurrency Migration
- Created [20261130210000_p2e_atomic_idempotency_and_versions.sql](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/migrations/20261130210000_p2e_atomic_idempotency_and_versions.sql) adding:
  - `ai_enrichment_version` and `status ('reserved' | 'completed')` on `public.ats_idempotency_cache`.
  - `reserve_ats_idempotency(...)` using `INSERT ... ON CONFLICT (user_id, idempotency_key) DO NOTHING` + `SELECT ... FOR UPDATE`.
  - `complete_ats_idempotency(...)` and `release_ats_idempotency(...)` (all `REVOKE ALL FROM anon, authenticated, public; GRANT EXECUTE ... TO service_role`).
- Updated [ats-score-v2/index.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/ats-score-v2/index.ts) to acquire atomic reservations before `consume_scan`, wait briefly on `in_flight` duplicates, release reservations on failure, and include `engineVersion` (`2.1.0`), `scoringConfigVersion` (`2.1.0`), and `aiConfigVersion` in cache keys.

## 3. Deno Edge Function & Security Test Results (`6 passed | 0 failed`)
Verified via `deno test --config supabase/functions/deno.json --allow-env --allow-net supabase/functions/ats-score-v2/index.test.ts`:
1. Unauthenticated requests rejected (`401`).
2. Disabled feature flag enforced server-side (`403`).
3. Invalid (`400`) and oversized (`413`) inputs rejected with `0` scan credits consumed.
4. Authoritative server-side V2 scoring (`2.1.0`) ignores client-sent scores, isolates per-user cache, and prevents cross-user cache hits.
5. Cold-start durable DB idempotency consumes `0` credits across instances.
6. Simultaneous `Promise.all` identical requests across two cold instances consume **1** credit total; changing `aiConfigVersion` invalidates the cache key.

## 4. Live Gemini API Blocker & Existing Security Regressions
- `GEMINI_API_KEY`, `GOOGLE_API_KEY`, and `LOVABLE_API_KEY` are not configured in `.env` or environment variables; live LLM latency/token/cost measurements could not be executed. Deterministic timeout fallback and PII redaction (`redactPiiForAi`) are verified via mocked provider tests.
- Preserved security suites (`securityAndRbac.test.ts`: 10 tests, `urlScraperSsrf.test.ts`: 7 tests) all passed.
