# ResumeShot — Production Deployment & Rollout Checklist

**Target Environment:** Production (`ResumeShot.in` / Vercel + Supabase)  
**Branch:** `p0-p1-implementation` -> `main`  
**Date:** November 29, 2026  
**Status:** **READY FOR DEPLOYMENT**

---

## 1. Pre-Deployment Checklist

- [ ] **1.1 Git Branch State:**
  - Verify working branch is `p0-p1-implementation`.
  - Ensure all automated tests pass: `cmd /c npm test` (61/61 passed).
  - Ensure TypeScript typecheck is clean: `cmd /c npx tsc --noEmit` (0 errors).
  - Ensure production build passes: `cmd /c npm run build` (42 chunks rendered).
- [ ] **1.2 Database Backup:**
  - In Supabase Dashboard -> Database -> Backups, take a manual snapshot or run `supabase db dump -f pre_p0_p1_backup.sql`.
- [ ] **1.3 Environment Secrets Configuration:**
  - Ensure the following Supabase secrets are set in production:
    - `ADMIN_BOOTSTRAP_SECRET`: High-entropy random secret (e.g. 64-char hex string).
    - `ADMIN_BOOTSTRAP_PASSWORD`: Strong administrator passphrase.
    - `ADMIN_EMAIL`: `nandunaidu656565@gmail.com`.
    - `GEMINI_API_KEY`: Active Google Generative AI API key.
    - `SUPABASE_SERVICE_ROLE_KEY`: Service role key.

---

## 2. Staged Deployment Procedure

### Stage A: Database Hardening Migration
1. Apply `supabase/migrations/20261129180000_p0_security_hardening.sql`:
   ```bash
   supabase db push
   # Or execute SQL contents directly in the Supabase Dashboard SQL Editor
   ```
2. Verify that `public.leads` RLS is active:
   ```sql
   SELECT relname, relrowsecurity FROM pg_class WHERE relname IN ('leads', 'login_attempts');
   ```
   Both tables must return `relrowsecurity = true`.
3. Verify that `public.record_login_attempt` function exists:
   ```sql
   SELECT proname FROM pg_proc WHERE proname = 'record_login_attempt';
   ```
4. Schedule automated daily cleanup of old login attempts:
   ```sql
   SELECT cron.schedule('daily-login-attempts-cleanup', '0 2 * * *', 'SELECT public.cleanup_old_login_attempts();');
   ```

### Stage B: Edge Functions Deployment
Deploy the updated edge functions:
```bash
supabase functions deploy _shared
supabase functions deploy ats-score
supabase functions deploy jd-from-url
supabase functions deploy admin-bootstrap
supabase functions deploy admin-user-actions
supabase functions deploy admin-financial-ops
supabase functions deploy admin-growth-ops
supabase functions deploy admin-list-users
supabase functions deploy admin-send-message
supabase functions deploy admin-update-plan
supabase functions deploy analyze-resume
```

### Stage C: Web Frontend Deployment
1. Create a pull request from `p0-p1-implementation` to `main`.
2. Review and merge the PR.
3. Trigger production build on Vercel:
   ```bash
   vercel --prod
   ```

---

## 3. Post-Deployment Smoke Test & Verification

Perform immediate smoke tests in the production environment:

- [ ] **Smoke Test 1: SEC-01 Leads Table Privacy**
  - Open an incognito browser tab without authentication.
  - Using browser console:
    ```javascript
    const { data, error } = await supabase.from('leads').select('*');
    console.log({ data, error });
    ```
  - **Expected:** `error` is returned or `data` is empty `[]`. No leads are returned to unauthenticated users.
  - Submit a test lead on the landing page modal (`test-lead@domain.com`).
  - **Expected:** Submission succeeds with confirmation toast.

- [ ] **Smoke Test 2: SEC-02 Administrative Authorization**
  - Log in with non-admin user credentials.
  - Attempt to access administrative routes or call `admin-user-actions`.
  - **Expected:** Rejected with `403 Forbidden`.
  - Log in with legitimate administrator credentials (`nandunaidu656565@gmail.com`).
  - **Expected:** Administrative dashboard renders metrics and user list cleanly.

- [ ] **Smoke Test 3: SEC-03 Login Attempt Audit Logging**
  - Attempt a failed login on `/auth`.
  - Check in Supabase SQL editor:
    ```sql
    SELECT * FROM public.login_attempts ORDER BY created_at DESC LIMIT 5;
    ```
  - **Expected:** Failed attempt recorded with bounded email and sanitized fields.

- [ ] **Smoke Test 4: NET-01 SSRF Prevention**
  - In URL job scraper, test pasting `http://169.254.169.254/latest/meta-data/` or `http://127.0.0.1:8080`.
  - **Expected:** Immediate `400 Bad Request` ("Blocked request: Access to private, link-local, or cloud metadata IP ranges is prohibited.").
  - Test pasting a legitimate job URL (`https://careers.google.com/jobs/results/12345`).
  - **Expected:** Successfully connects and parses job description.

- [ ] **Smoke Test 5: ATS-01 Scoring Determinism**
  - Score a resume on the landing page (`/`).
  - Score the exact same resume and job description inside the dashboard tool.
  - **Expected:** Both tools output the exact same overall ATS score and category points.

- [ ] **Smoke Test 6: Resume Builder & Export**
  - Open `/tools/resume-builder`.
  - **Expected:** Page loads immediately (< 1.5s) without bundle lag.
  - Add a custom section with heading "Disclosure" and custom text.
  - Switch templates between `Modern`, `Centered Serif`, and `Ivy League`.
  - **Expected:** Custom section renders with clear headings and proper section gap.
  - Download PDF and DOCX.
  - **Expected:** Exported files contain selectable text, custom sections, and standard A4 dimensions.

---

## 4. Rollback Plan

If an unexpected production incident occurs during rollout:

1. **Frontend Revert:**
   - In Vercel Dashboard -> Deployments, immediately promote the previous production deployment with 1 click.
2. **Database Policies Rollback:**
   - If emergency policy rollback is required, execute the following script:
     ```sql
     -- Emergency fallback only
     DROP POLICY IF EXISTS "Only admin can read leads" ON public.leads;
     DROP POLICY IF EXISTS "Anyone can insert valid leads" ON public.leads;
     CREATE POLICY "Temporary emergency insert leads" ON public.leads FOR INSERT TO anon, authenticated WITH CHECK (true);
     ```
3. **Edge Functions Rollback:**
   - Redeploy the previous Git commit tagged before rollout:
     ```bash
     git checkout af4ceb0
     supabase functions deploy ats-score
     supabase functions deploy jd-from-url
     ```
