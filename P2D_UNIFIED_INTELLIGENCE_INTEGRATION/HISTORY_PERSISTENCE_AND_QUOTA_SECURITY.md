# Historical Persistence & Quota Security Report (P2D)

## 1. Database Migration (`20261130200000_p2d_history_and_idempotency.sql`)
- Adds `scoring_config_version`, `idempotency_key` (unique partial index per `(user_id, idempotency_key)`), and `v2_result jsonb` to `public.optimizations`.
- Creates `public.ats_idempotency_cache` with strict RLS (`auth.uid() = user_id` for `SELECT` and `DELETE`; `REVOKE ALL FROM anon, public`).
- Reopening completed V2 results in [Results.tsx](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/pages/Results.tsx) validates and renders `opt.v2_result` locally with zero credit consumption.

## 2. Durable Idempotency (`supabase/functions/ats-score-v2/index.ts`)
- Checks both in-memory TTL cache and durable `ats_idempotency_cache` BEFORE invoking `consume_scan`.
- Tested in [ats-score-v2/index.test.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/ats-score-v2/index.test.ts): simulated cold-start second backend instance (`new UserIsolatedAnalysisCache()`) hits durable cache, returns stored `v2_result`, and consumes `0` additional scan credits.
- `ats_engine_v2` production feature flag remains disabled (`enabled = false`, `rollout_percent = 0`).
