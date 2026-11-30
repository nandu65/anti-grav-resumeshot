-- Migration: 20261130200000_p2d_history_and_idempotency.sql
-- Adds full immutable V2 analysis persistence and durable DB-backed idempotency per user.

ALTER TABLE public.optimizations
  ADD COLUMN IF NOT EXISTS scoring_config_version text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS idempotency_key text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS v2_result jsonb DEFAULT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_optimizations_user_idempotency
  ON public.optimizations (user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

COMMENT ON COLUMN public.optimizations.scoring_config_version IS 'Scoring configuration version (e.g. 2.0.0) used to compute v2_scores/v2_result';
COMMENT ON COLUMN public.optimizations.idempotency_key IS 'Deterministic per-user content+version digest preventing duplicate scan consumption across retries';
COMMENT ON COLUMN public.optimizations.v2_result IS 'Full immutable AtsEngineV2Result snapshot for zero-credit historical rehydration';

-- Durable per-user idempotency cache (survives serverless cold starts & multi-instance routing)
CREATE TABLE IF NOT EXISTS public.ats_idempotency_cache (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  idempotency_key text NOT NULL,
  engine_version text NOT NULL DEFAULT '2.0.0',
  scoring_config_version text NOT NULL DEFAULT '2.0.0',
  v2_result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  UNIQUE (user_id, idempotency_key)
);

ALTER TABLE public.ats_idempotency_cache ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.ats_idempotency_cache FROM anon, authenticated, public;
GRANT SELECT, DELETE ON public.ats_idempotency_cache TO authenticated;
GRANT ALL ON public.ats_idempotency_cache TO service_role;

DROP POLICY IF EXISTS "Users can view own idempotency cache" ON public.ats_idempotency_cache;
CREATE POLICY "Users can view own idempotency cache" ON public.ats_idempotency_cache
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own idempotency cache" ON public.ats_idempotency_cache;
CREATE POLICY "Users can delete own idempotency cache" ON public.ats_idempotency_cache
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);
