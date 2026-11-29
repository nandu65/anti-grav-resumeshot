# Production Rollback Plan: ResumeShot.in

**Document Version:** 1.0.0  
**Date:** November 29, 2026  

---

## 1. Trigger Conditions for Rollback

A rollback should be initiated if any of the following critical conditions occur post-deployment:
1. Legitimate users are unable to log in, register, or access the dashboard.
2. The Resume Builder fails to render existing resumes or reports fatal state corruption.
3. Supabase Edge Functions return persistent 500 errors across core scan features.
4. Database migrations cause lock contention or fail to process customer transactions.

---

## 2. Component Rollback Procedures

### 2.1 Frontend Rollback (Vercel)
1. Open the **Vercel Dashboard** for `ResumeShot.in`.
2. Navigate to the **Deployments** tab.
3. Identify the last known stable deployment prior to `p0-p1-implementation`.
4. Click the three dots menu `...` and select **Promote to Production** / **Instant Rollback**.
5. Propagation time: < 30 seconds globally.

### 2.2 Backend Edge Functions Rollback
If an edge function causes unforeseen regressions:
```bash
git checkout main
supabase functions deploy ats-score
supabase functions deploy admin-list-users
# etc.
```

### 2.3 Database RLS Rollback
If the hardened RLS policy on `public.leads` needs temporary relaxation during investigation:
```sql
-- Temporary emergency policy fallback
CREATE POLICY "emergency_temp_leads_read" ON public.leads
  FOR SELECT TO authenticated USING (true);
```
To revert the migration completely:
```sql
DROP POLICY IF EXISTS "admin_read_leads" ON public.leads;
DROP POLICY IF EXISTS "anon_submit_leads" ON public.leads;
ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_email_format_check;
ALTER TABLE public.login_attempts DROP CONSTRAINT IF EXISTS login_attempts_email_len;
DROP FUNCTION IF EXISTS public.cleanup_old_login_attempts();
```

---

## 3. Communication & Incident Management
- Maintain an incident log detailing error timestamps, user reports, and system telemetry.
- Notify administrators via secure channel once rollback is finalized.
