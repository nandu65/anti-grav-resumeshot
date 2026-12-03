-- Migration: 20261203120000_p3d_company_research_and_cover_letters.sql
-- Separates versioned public company research caching from strict user-isolated cover letter versions.

CREATE TABLE IF NOT EXISTS public.company_research_cache (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id text NOT NULL,
  methodology_version text NOT NULL DEFAULT 'p3d-company-research-v1',
  research_mode text NOT NULL,
  report_json jsonb NOT NULL,
  sources_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  retrieved_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, methodology_version)
);

CREATE INDEX IF NOT EXISTS idx_company_research_cache_expires
  ON public.company_research_cache (expires_at);

ALTER TABLE public.company_research_cache ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.company_research_cache FROM anon, public;
GRANT SELECT ON public.company_research_cache TO authenticated;
GRANT ALL ON public.company_research_cache TO service_role;

DROP POLICY IF EXISTS "Authenticated users can read public company cache" ON public.company_research_cache;
CREATE POLICY "Authenticated users can read public company cache" ON public.company_research_cache
  FOR SELECT TO authenticated
  USING (true);

CREATE TABLE IF NOT EXISTS public.cover_letter_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  optimization_id uuid NULL REFERENCES public.optimizations(id) ON DELETE SET NULL,
  resume_version_id text NOT NULL,
  target_company text NOT NULL,
  target_job_title text NOT NULL,
  writing_mode text NOT NULL DEFAULT 'professional',
  letter_length text NOT NULL DEFAULT 'standard',
  career_persona text NOT NULL DEFAULT 'experienced',
  paragraphs jsonb NOT NULL DEFAULT '[]'::jsonb,
  full_text text NOT NULL,
  candidate_fact_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  company_source_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  verification_status text NOT NULL DEFAULT 'requires_confirmation',
  user_confirmed_facts jsonb NOT NULL DEFAULT '[]'::jsonb,
  ai_config_version text NOT NULL DEFAULT 'p3d-cover-letter-v1',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cover_letter_versions_user_created
  ON public.cover_letter_versions (user_id, created_at DESC);

ALTER TABLE public.cover_letter_versions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.cover_letter_versions FROM anon, authenticated, public;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cover_letter_versions TO authenticated;
GRANT ALL ON public.cover_letter_versions TO service_role;

DROP POLICY IF EXISTS "Users can view own cover letter versions" ON public.cover_letter_versions;
CREATE POLICY "Users can view own cover letter versions" ON public.cover_letter_versions
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own cover letter versions" ON public.cover_letter_versions;
CREATE POLICY "Users can create own cover letter versions" ON public.cover_letter_versions
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own cover letter versions" ON public.cover_letter_versions;
CREATE POLICY "Users can update own cover letter versions" ON public.cover_letter_versions
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own cover letter versions" ON public.cover_letter_versions;
CREATE POLICY "Users can delete own cover letter versions" ON public.cover_letter_versions
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);
