# Production Deployment Checklist: ResumeShot.in

**Document Version:** 1.0.0  
**Date:** November 29, 2026  
**Target Environment:** Production (`ResumeShot.in` / Vercel + Supabase)  

---

## 1. Pre-Deployment Phase

- [x] Dedicated branch `p0-p1-implementation` established and verified.
- [x] TypeScript compiler passes cleanly (`npx tsc --noEmit` -> 0 errors).
- [x] Full automated test suite passes (`npm test` -> 28/28 tests passed).
- [x] Production build passes cleanly (`npm run build` -> 42 production chunks).
- [x] No sensitive API keys or credentials committed to source code.
- [ ] Configure Supabase environment secrets:
  - `ADMIN_EMAIL` (authorized admin notification email)
  - `ADMIN_BOOTSTRAP_SECRET` (secure random string for one-time initialization)

---

## 2. Database Migration Phase

- [ ] Take a manual backup snapshot in Supabase Dashboard.
- [ ] Execute `supabase/migrations/20261129180000_p0_security_hardening.sql`.
- [ ] Verify `leads` table RLS restricts anonymous read access.
- [ ] Verify `login_attempts` CHECK constraints are active.
- [ ] Verify `cleanup_old_login_attempts()` function is created.

---

## 3. Edge Functions Deployment Phase

- [ ] Deploy updated edge functions:
  ```bash
  supabase functions deploy ats-score
  supabase functions deploy jd-from-url
  supabase functions deploy admin-list-users
  supabase functions deploy admin-update-plan
  supabase functions deploy admin-user-actions
  supabase functions deploy admin-financial-ops
  supabase functions deploy admin-growth-ops
  supabase functions deploy admin-send-message
  supabase functions deploy admin-bootstrap
  ```

---

## 4. Frontend Application Deployment Phase

- [ ] Merge `p0-p1-implementation` to `main`.
- [ ] Deploy to Vercel production.
- [ ] Clear Vercel build cache to ensure clean dependency bundle.
- [ ] Verify HTTP 200 on all core routes:
  - `/` (Landing page)
  - `/tools/resume-builder` (Resume Builder)
  - `/auth` (Authentication)
  - `/admin` (Admin portal with role check)

---

## 5. Post-Deployment Verification (Sanity Tests)

- [ ] Test anonymous ATS scan on landing page (`/` -> TryNow).
- [ ] Test Resume Builder loading speed, section spacing, and multi-page preview.
- [ ] Test custom section "DISCLOSURE" addition and persistence.
- [ ] Test PDF download and Vector Print dialog (`Ctrl+P` / Print button).
- [ ] Verify admin portal access is forbidden for non-admin accounts.
