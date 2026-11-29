-- Migration: 20261129180000_p0_security_hardening.sql
-- Fixes SEC-01 (Leads Table Exposure) and SEC-03 (Login Attempts Flooding & Retention)

-- ============================================================================
-- 1. SEC-01: Harden public.leads Table RLS and Grants
-- ============================================================================

-- Ensure Row Level Security is active
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

-- Configure explicit PostgreSQL table-level privileges
REVOKE ALL ON public.leads FROM anon, authenticated, public;
GRANT SELECT ON public.leads TO authenticated;
GRANT INSERT ON public.leads TO anon, authenticated;
GRANT ALL ON public.leads TO service_role;

-- Purge any prior permissive read or write policies
DROP POLICY IF EXISTS "Anyone can read leads" ON public.leads;
DROP POLICY IF EXISTS "Public can read leads" ON public.leads;
DROP POLICY IF EXISTS "Enable read access for all users" ON public.leads;
DROP POLICY IF EXISTS "Only admin can read leads" ON public.leads;
DROP POLICY IF EXISTS "Anyone can insert leads" ON public.leads;
DROP POLICY IF EXISTS "Anyone can insert valid leads" ON public.leads;

-- Restrict lead retrieval strictly to authenticated administrators via authoritative RBAC
CREATE POLICY "Only admin can read leads" ON public.leads
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Protect lead ingestion with schema and email validation
CREATE POLICY "Anyone can insert valid leads" ON public.leads
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    email IS NOT NULL AND
    length(trim(email)) >= 3 AND
    length(trim(email)) <= 255 AND
    email NOT LIKE '%..%' AND
    email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$'
  );

-- ============================================================================
-- 2. SEC-03: Harden public.login_attempts Table with Server-Side Abuse Prevention
-- ============================================================================

-- Ensure Row Level Security is active
ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;

-- Revoke direct table insertion from anonymous and regular authenticated users
-- All logging must be routed through the server-side rate-limited RPC
REVOKE ALL ON public.login_attempts FROM anon, authenticated, public;
GRANT SELECT ON public.login_attempts TO authenticated;
GRANT ALL ON public.login_attempts TO service_role;

-- Purge legacy policies
DROP POLICY IF EXISTS "Anyone can log an attempt" ON public.login_attempts;
DROP POLICY IF EXISTS "Controlled login attempt logging" ON public.login_attempts;
DROP POLICY IF EXISTS "Only admin can read attempts" ON public.login_attempts;

-- Restrict attempt audit logs strictly to administrators
CREATE POLICY "Only admin can read attempts" ON public.login_attempts
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Controlled, rate-limited logging function
CREATE OR REPLACE FUNCTION public.record_login_attempt(
  p_email text,
  p_success boolean,
  p_user_agent text DEFAULT NULL,
  p_error text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_email text;
  v_clean_ua text;
  v_clean_error text;
  v_recent_count int;
BEGIN
  -- 1. Input sanitization and bounded lengths
  v_clean_email := lower(trim(substring(COALESCE(p_email, '') from 1 for 255)));
  v_clean_ua := substring(COALESCE(p_user_agent, '') from 1 for 512);
  v_clean_error := substring(COALESCE(p_error, '') from 1 for 512);

  IF v_clean_email = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid email');
  END IF;

  -- 2. Sliding window rate limiting: max 15 attempts per email in 5 minutes
  SELECT count(*) INTO v_recent_count
  FROM public.login_attempts
  WHERE lower(email) = v_clean_email
    AND created_at >= (now() - interval '5 minutes');

  IF v_recent_count >= 15 THEN
    RETURN jsonb_build_object(
      'success', false,
      'rate_limited', true,
      'error', 'Too many attempts. Please try again in 5 minutes.'
    );
  END IF;

  -- 3. Controlled insertion
  INSERT INTO public.login_attempts (email, success, user_agent, error, created_at)
  VALUES (v_clean_email, p_success, v_clean_ua, v_clean_error, now());

  RETURN jsonb_build_object('success', true, 'rate_limited', false);
END;
$$;

REVOKE ALL ON FUNCTION public.record_login_attempt(text, boolean, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_login_attempt(text, boolean, text, text) TO anon, authenticated, service_role;

-- Automated 30-day retention cleanup function
CREATE OR REPLACE FUNCTION public.cleanup_old_login_attempts()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.login_attempts
  WHERE created_at < now() - interval '30 days';
$$;

REVOKE EXECUTE ON FUNCTION public.cleanup_old_login_attempts() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.cleanup_old_login_attempts() TO authenticated, service_role;
