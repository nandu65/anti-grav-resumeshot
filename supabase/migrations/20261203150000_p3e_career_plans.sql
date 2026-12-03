-- Migration: 20261203150000_p3e_career_plans.sql
-- User-owned career goals, preferences, skill gaps, and development roadmaps with strict RLS.

CREATE TABLE IF NOT EXISTS public.career_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  resume_version_id text NOT NULL,
  selected_occupation_id text NOT NULL,
  selected_career_target text NOT NULL,
  user_preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  supporting_evidence jsonb NOT NULL DEFAULT '[]'::jsonb,
  identified_skill_gaps jsonb NOT NULL DEFAULT '[]'::jsonb,
  development_roadmap jsonb NOT NULL DEFAULT '[]'::jsonb,
  completion_status text NOT NULL DEFAULT 'in_progress' CHECK (completion_status IN ('planned', 'in_progress', 'completed', 'archived')),
  knowledge_version text NOT NULL DEFAULT 'p3e-occ-v1.0.0',
  model_version text NOT NULL DEFAULT 'p3e-career-v1.0.0',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_career_plans_user_created
  ON public.career_plans (user_id, created_at DESC);

ALTER TABLE public.career_plans ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.career_plans FROM anon, authenticated, public;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.career_plans TO authenticated;
GRANT ALL ON public.career_plans TO service_role;

DROP POLICY IF EXISTS "Users can view own career plans" ON public.career_plans;
CREATE POLICY "Users can view own career plans" ON public.career_plans
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own career plans" ON public.career_plans;
CREATE POLICY "Users can create own career plans" ON public.career_plans
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own career plans" ON public.career_plans;
CREATE POLICY "Users can update own career plans" ON public.career_plans
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own career plans" ON public.career_plans;
CREATE POLICY "Users can delete own career plans" ON public.career_plans
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);
