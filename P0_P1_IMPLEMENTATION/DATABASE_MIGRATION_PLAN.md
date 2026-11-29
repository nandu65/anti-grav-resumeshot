# Database Migration Plan: ResumeShot.in

**Document Version:** 1.0.0  
**Date:** November 29, 2026  
**Migration File:** `supabase/migrations/20261129180000_p0_security_hardening.sql`  

---

## 1. Migration Purpose

Apply security hardening to `public.leads` and `public.login_attempts` tables without interrupting legitimate lead capture or authentication logging.

---

## 2. Pre-Migration Prerequisites

1. Access to Supabase Project Dashboard / CLI for `ResumeShot.in`.
2. Verified database backup snapshot before applying schema changes.
3. Confirmation of the existence of `public.user_roles` and `public.has_role(uuid, app_role)`.

---

## 3. Step-by-Step Execution Procedure

### Step 1: Backup Verification
Export current tables metadata and verify integrity:
```bash
supabase db dump -f pre_p0_backup.sql
```

### Step 2: Apply Migration
Run migration via Supabase CLI or SQL Editor:
```bash
supabase db push
```
Or execute `supabase/migrations/20261129180000_p0_security_hardening.sql` directly in Supabase SQL Query Editor.

### Step 3: Verify Row-Level Security Status
Run validation query in SQL Editor:
```sql
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
  AND tablename IN ('leads', 'login_attempts');
```
Expected output: `rowsecurity = true` for both tables.

### Step 4: Verify Anonymous Access Restrictions
Execute test query as anonymous client:
```sql
SET ROLE anon;
SELECT * FROM public.leads;
```
Expected output: Query returns 0 rows (permission denied or empty result).
Reset role:
```sql
RESET ROLE;
```

### Step 5: Configure Maintenance Cron (Optional)
If `pg_cron` extension is enabled in Supabase, schedule the 30-day retention cleanup:
```sql
SELECT cron.schedule('cleanup-login-attempts', '0 3 * * *', 'SELECT public.cleanup_old_login_attempts();');
```
