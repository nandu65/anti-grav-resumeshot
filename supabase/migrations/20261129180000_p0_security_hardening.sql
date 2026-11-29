-- Migration: 20261129180000_p0_security_hardening.sql
-- Fixes SEC-01 (Leads Table Exposure) and SEC-03 (Login Attempts Flooding & Hardcoded Admin Policy)

-- ============================================================================
-- 1. SEC-01: Harden public.leads Table RLS
-- ============================================================================

-- Revoke dangerous public read access
REVOKE SELECT ON public.leads FROM anon;
DROP POLICY IF EXISTS "Anyone can read leads" ON public.leads;

-- Restrict lead retrieval strictly to authenticated administrators
CREATE POLICY "Only admin can read leads" ON public.leads
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Ensure insert validation to prevent arbitrary payload injection
DROP POLICY IF EXISTS "Anyone can insert leads" ON public.leads;
CREATE POLICY "Anyone can insert valid leads" ON public.leads
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    length(email) >= 3 AND
    length(email) <= 255 AND
    email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
  );

-- ============================================================================
-- 2. SEC-03: Harden public.login_attempts Table
-- ============================================================================

-- Drop unrestricted open insert policy
DROP POLICY IF EXISTS "Anyone can log an attempt" ON public.login_attempts;

-- Enforce payload boundaries to prevent table storage exhaustion / bloat
CREATE POLICY "Controlled login attempt logging" ON public.login_attempts
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    (email IS NULL OR length(email) <= 255) AND
    (ip IS NULL OR length(ip) <= 64) AND
    (user_agent IS NULL OR length(user_agent) <= 512) AND
    (error IS NULL OR length(error) <= 512)
  );

-- Remove hardcoded email check in SELECT policy and enforce RBAC
DROP POLICY IF EXISTS "Only admin can read attempts" ON public.login_attempts;
CREATE POLICY "Only admin can read attempts" ON public.login_attempts
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Add retention cleanup function for scheduled database hygiene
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
