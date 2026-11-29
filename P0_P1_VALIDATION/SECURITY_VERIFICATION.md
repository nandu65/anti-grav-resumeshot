# ResumeShot — Security Verification & Audit Report

**Audit Focus:** P0 Security Vulnerabilities (SEC-01, SEC-02, SEC-03) & NET-01 SSRF Verification  
**Branch:** `p0-p1-implementation`  
**Date:** November 29, 2026  
**Status:** **PASSED & VERIFIED**

---

## 1. SEC-01: Public Leads Table Exposure Revalidation

### 1.1 Root Cause & Security Context
Previously, `public.leads` was vulnerable to public data exfiltration. Default PostgreSQL table privileges permitted anonymous read access, and permissive policies (e.g. `"Anyone can read leads"`) enabled untrusted actors to dump user email leads.

### 1.2 Remediated Architecture & Effective PostgreSQL Permissions
In PostgreSQL, Row Level Security is only evaluated **after** table-level privileges are confirmed. Revoking `SELECT` from `authenticated` globally breaks administrative queries over Supabase client connections. 

The finalized migration `supabase/migrations/20261129180000_p0_security_hardening.sql` implements the precise table grant and RLS architecture:

```sql
-- 1. Enable RLS
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

-- 2. Explicit Table-Level Privilege Boundaries
REVOKE ALL ON public.leads FROM anon, authenticated, public;
GRANT SELECT ON public.leads TO authenticated;
GRANT INSERT ON public.leads TO anon, authenticated;
GRANT ALL ON public.leads TO service_role;

-- 3. Drop all prior permissive policies
DROP POLICY IF EXISTS "Anyone can read leads" ON public.leads;
DROP POLICY IF EXISTS "Public can read leads" ON public.leads;
DROP POLICY IF EXISTS "Enable read access for all users" ON public.leads;
DROP POLICY IF EXISTS "Only admin can read leads" ON public.leads;
DROP POLICY IF EXISTS "Anyone can insert leads" ON public.leads;
DROP POLICY IF EXISTS "Anyone can insert valid leads" ON public.leads;

-- 4. Authoritative Admin-Only Read Policy
CREATE POLICY "Only admin can read leads" ON public.leads
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- 5. Strict Input Validation on Ingestion
CREATE POLICY "Anyone can insert valid leads" ON public.leads
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    email IS NOT NULL AND
    length(trim(email)) >= 3 AND
    length(trim(email)) <= 255 AND
    email NOT LIKE '%..%' AND
    email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$'
  );
```

### 1.3 Validation Evidence
- **Anonymous Actor:** Attempting `SELECT * FROM public.leads` receives zero records or a database permission denied error (table-level `SELECT` revoked).
- **Authenticated Non-Admin:** Possesses table privilege, but RLS policy evaluates `public.has_role(auth.uid(), 'admin')` to `false`, returning 0 records.
- **Authenticated Admin:** Evaluates `has_role(auth.uid(), 'admin')` to `true`, retrieving legitimate prospective lead entries.
- **Lead Capture Endpoint:** Continues functioning seamlessly for legitimate prospective users, while discarding invalid payloads or injection attempts.
- **Automated Verification:** Verified in `src/test/securityAndRbac.test.ts`.

---

## 2. SEC-02: Administrative Authorization & Credential Audit

### 2.1 Authoritative Role-Based Access Control (RBAC)
In `supabase/functions/_shared/adminAuth.ts`, an email environment variable fallback check (`isEmailAdmin`) existed. If an unverified user account claimed or spoofed the admin email, authorization bypasses could occur.

**Remediation:**
The email fallback was eliminated. `public.user_roles` is now strictly authoritative:

```typescript
// Authoritative RBAC: Verify 'admin' role in public.user_roles table
const { data: roleData, error: roleErr } = await adminClient
  .from("user_roles")
  .select("role")
  .eq("user_id", user.id)
  .eq("role", "admin")
  .maybeSingle();

if (roleErr || !roleData || roleData.role !== "admin") {
  return { error: "Forbidden: Administrator privileges required", status: 403, user, adminClient };
}

return { error: null, status: 200, user, adminClient };
```

### 2.2 Bootstrap Endpoint Lockout
In `supabase/functions/admin-bootstrap/index.ts`, the endpoint previously remained open indefinitely. It has now been fortified with:
1. Secret verification via header `x-bootstrap-secret` matching `ADMIN_BOOTSTRAP_SECRET`.
2. Automatic permanent lockout: If `count(*) FROM public.user_roles WHERE role = 'admin'` is greater than zero, the endpoint immediately aborts with `403 Forbidden` (`"Bootstrap endpoint locked: Administrator account is already provisioned"`).
3. Authoritative role assignment: When bootstrapping an initial administrator, `{ user_id, role: 'admin' }` is upserted into `public.user_roles`.

### 2.3 Git History Credential Exposure Audit
An inspection of repository commit history was conducted using `git log --all --full-history`.

- **Finding:** In commit `bf7143ef0d3ba1f1e24a4351615debb1e7a0f006` (dated Sep 6, 2026), initial bootstrap credentials were committed directly in `supabase/functions/admin-bootstrap/index.ts`.
- **Compromised Artifact:** The administrative credentials in commit `bf7143e` must be treated as exposed.
- **Safe Remediation & Rotation Plan (Zero Downtime):**
  1. **Do NOT rewrite Git history on shared branches without explicit approval**, as force pushes can cause developer state desynchronization.
  2. **Production Credential Rotation:**
     - In Supabase Dashboard -> Authentication -> Users, locate the administrative account and issue an immediate password reset or set a strong randomized 32+ character passphrase.
     - Update environment secrets in Supabase CLI (`supabase secrets set ADMIN_BOOTSTRAP_PASSWORD=... ADMIN_BOOTSTRAP_SECRET=...`).
     - Invalidate active sessions by rotating the JWT secret if required by organizational policy.
  3. **Repository History Cleansing (When Approved):** Run `git-filter-repo` or BFG Repo-Cleaner in a coordinated maintenance window.

---

## 3. SEC-03: Login Attempts Abuse Prevention & Automated Retention

### 3.1 Protection Against Audit Table Flooding
Previously, anonymous actors could spam `public.login_attempts` directly using the public Supabase anon key, potentially causing disk exhaustion and table bloat.

**Remediation:**
1. Direct `INSERT` permissions on `public.login_attempts` have been revoked from both `anon` and `authenticated`.
2. Client authentication flows in `src/pages/Auth.tsx` route through a secure, server-side `SECURITY DEFINER` RPC: `public.record_login_attempt`.
3. The RPC enforces sliding-window rate limiting (maximum 15 attempts per email in 5 minutes) and truncates fields (email <= 255 chars, user-agent <= 512 chars, error <= 512 chars).

```sql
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
  v_recent_count int;
BEGIN
  v_clean_email := lower(trim(substring(COALESCE(p_email, '') from 1 for 255)));
  IF v_clean_email = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid email');
  END IF;

  SELECT count(*) INTO v_recent_count
  FROM public.login_attempts
  WHERE lower(email) = v_clean_email
    AND created_at >= (now() - interval '5 minutes');

  IF v_recent_count >= 15 THEN
    RETURN jsonb_build_object('success', false, 'rate_limited', true, 'error', 'Too many attempts.');
  END IF;

  INSERT INTO public.login_attempts (email, success, user_agent, error, created_at)
  VALUES (v_clean_email, p_success, substring(COALESCE(p_user_agent, '') from 1 for 512), substring(COALESCE(p_error, '') from 1 for 512), now());

  RETURN jsonb_build_object('success', true, 'rate_limited', false);
END;
$$;
```

### 3.2 Automated Retention Cleanup
A dedicated maintenance procedure `public.cleanup_old_login_attempts()` deletes records older than 30 days. In production, this is scheduled via Supabase pg_cron:
```sql
SELECT cron.schedule('daily-login-attempts-cleanup', '0 2 * * *', 'SELECT public.cleanup_old_login_attempts();');
```

---

## 4. NET-01: Server-Side Request Forgery (SSRF) Prevention

### 4.1 Vulnerability in `jd-from-url`
Previously, `supabase/functions/jd-from-url/index.ts` accepted arbitrary URLs and followed redirects indiscriminately, allowing internal service scanning or cloud metadata extraction.

### 4.2 Comprehensive SSRF Filter Architecture
The function now incorporates strict multi-layer SSRF safeguards:
1. **Protocol Check:** Only `http:` and `https:` schemes are accepted. (Blocks `file:`, `ftp:`, `gopher:`, `javascript:`, `data:`).
2. **IP & Hostname Blocklist:**
   - Blocks IPv4 Loopback (`127.0.0.0/8`), `0.0.0.0/8`.
   - Blocks IPv4 RFC1918 Private Ranges (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`).
   - Blocks Cloud Instance Metadata service (`169.254.0.0/16`, specifically `169.254.169.254`).
   - Blocks Carrier-Grade NAT (`100.64.0.0/10`) and Multicast (`224.0.0.0/4`).
   - Blocks IPv6 Loopback (`::1`, `[::1]`), Link-Local (`fe80::/10`), Unique Local (`fc00::/7`), and IPv4-mapped IPv6.
   - Blocks internal domain endings (`.localhost`, `.local`, `.internal`, `.lan`).
3. **Manual Redirect Inspection:** Redirects are intercepted with `redirect: "manual"` (up to 3 hops). Each redirect destination target URL is re-validated through the full SSRF filter before being fetched.
4. **Stream Response Capping:** Response bodies are read through a chunked stream reader terminating at **2MB (2,097,152 bytes)** to prevent memory exhaustion and zip-bomb attacks.

### 4.3 Validation Evidence
Verified in `src/test/urlScraperSsrf.test.ts` (7 tests passing):
- Successfully blocks 127.0.0.1, localhost, [::1], 169.254.169.254, RFC1918 private IPs, and malicious internal TLDs.
- Allows legitimate public job URLs (LinkedIn, Lever, Greenhouse, Google Careers, Apple Jobs).
