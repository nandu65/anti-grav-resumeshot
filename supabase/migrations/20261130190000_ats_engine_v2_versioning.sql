-- Migration: 20261130190000_ats_engine_v2_versioning.sql
-- Adds non-destructive versioning columns for ATS Engine 2.0 while preserving all v1 historical scores.

ALTER TABLE public.optimizations
  ADD COLUMN IF NOT EXISTS engine_version text NOT NULL DEFAULT '1.0.0',
  ADD COLUMN IF NOT EXISTS v2_scores jsonb DEFAULT NULL;

COMMENT ON COLUMN public.optimizations.engine_version IS 'ATS Engine version used to generate this record (e.g., 1.0.0 or 2.0.0)';
COMMENT ON COLUMN public.optimizations.v2_scores IS 'Independent three-score payload (jobCompatibility, atsReadiness, recruiterQuality) for ATS Engine 2.0';

-- Seed controlled feature flag (disabled by default for staged rollout)
INSERT INTO public.feature_flags (key, description, enabled, plans, rollout_percent)
VALUES (
  'ats_engine_v2',
  'Enable ATS Engine 2.0 three-score deterministic analysis pipeline',
  false,
  ARRAY['free', 'pro', 'pro_plus', 'enterprise'],
  0
)
ON CONFLICT (key) DO NOTHING;
