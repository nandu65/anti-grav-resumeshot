-- Migration: 20261201100000_p3b_tailoring_versions.sql
-- Persists approved evidence-based tailored resume versions separately from originals,
-- with full provenance, before/after ATS analysis snapshots, and strict user-owned RLS.

CREATE TABLE IF NOT EXISTS public.tailored_resume_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  original_optimization_id uuid NULL REFERENCES public.optimizations(id) ON DELETE SET NULL,
  target_job_ref text NULL,
  tailoring_session_id text NOT NULL,
  tailoring_mode text NOT NULL DEFAULT 'job_focused' CHECK (tailoring_mode IN ('light', 'job_focused', 'comprehensive')),
  accepted_suggestion_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  user_confirmed_facts jsonb NOT NULL DEFAULT '[]'::jsonb,
  engine_version text NOT NULL DEFAULT '2.1.0',
  ai_config_version text NOT NULL DEFAULT 'gemini-3-flash-preview',
  before_analysis jsonb NOT NULL,
  after_analysis jsonb NOT NULL,
  tailored_resume_text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tailored_versions_user_created
  ON public.tailored_resume_versions (user_id, created_at DESC);

ALTER TABLE public.tailored_resume_versions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.tailored_resume_versions FROM anon, authenticated, public;
GRANT SELECT, INSERT, DELETE ON public.tailored_resume_versions TO authenticated;
GRANT ALL ON public.tailored_resume_versions TO service_role;

DROP POLICY IF EXISTS "Users can view own tailored versions" ON public.tailored_resume_versions;
CREATE POLICY "Users can view own tailored versions" ON public.tailored_resume_versions
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own tailored versions" ON public.tailored_resume_versions;
CREATE POLICY "Users can create own tailored versions" ON public.tailored_resume_versions
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own tailored versions" ON public.tailored_resume_versions;
CREATE POLICY "Users can delete own tailored versions" ON public.tailored_resume_versions
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);
