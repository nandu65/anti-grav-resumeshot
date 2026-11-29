# Files Changed: ResumeShot.in P0 & P1 Implementation

**Document Version:** 1.0.0  
**Date:** November 29, 2026  
**Git Branch:** `p0-p1-implementation`  

---

## 1. Database Migrations
- `supabase/migrations/20261129180000_p0_security_hardening.sql` (NEW)
  - Revokes anon/authenticated SELECT on `public.leads`.
  - Grants admin-only SELECT on `public.leads` using `public.has_role(auth.uid(), 'admin')`.
  - Adds email validation CHECK constraints on `public.leads`.
  - Constrains payload lengths on `public.login_attempts`.
  - Replaces hardcoded email policy on `public.login_attempts`.
  - Creates 30-day automated cleanup function `public.cleanup_old_login_attempts()`.

---

## 2. Backend Edge Functions & Shared Helpers
- `supabase/functions/_shared/adminAuth.ts` (NEW)
  - Centralized authorization helper verifying user identity against `public.user_roles` and environment configuration.
- `supabase/functions/ats-score/index.ts` (MODIFIED)
  - Harmonized with `_shared/atsScore.ts` for unified deterministic scoring.
- `supabase/functions/jd-from-url/index.ts` (MODIFIED)
  - Added 9-second network abort timeout and human-readable feedback.
- `supabase/functions/admin-bootstrap/index.ts` (MODIFIED)
  - Removed plaintext credentials and hardcoded email; protected by `ADMIN_BOOTSTRAP_SECRET`.
- `supabase/functions/admin-list-users/index.ts` (MODIFIED)
  - Migrated to `verifyAdmin(req)`.
- `supabase/functions/admin-update-plan/index.ts` (MODIFIED)
  - Migrated to `verifyAdmin(req)`.
- `supabase/functions/admin-user-actions/index.ts` (MODIFIED)
  - Migrated to `verifyAdmin(req)`.
- `supabase/functions/admin-financial-ops/index.ts` (MODIFIED)
  - Migrated to `verifyAdmin(req)`.
- `supabase/functions/admin-growth-ops/index.ts` (MODIFIED)
  - Migrated to `verifyAdmin(req)`.
- `supabase/functions/admin-send-message/index.ts` (MODIFIED)
  - Migrated to `verifyAdmin(req)`.

---

## 3. Frontend Pages & Components
- `src/pages/Admin.tsx` (MODIFIED)
  - Removed static admin email checks; verifies dynamic role via `has_role` RPC.
- `src/pages/Auth.tsx` (MODIFIED)
  - Added payload bounds slicing on audit logging; added accessibility `autoComplete` attributes.
- `src/pages/tools/ResumeBuilder.tsx` (MODIFIED)
  - Synced `sheetWrapRef` background and height with multi-page bounds (`${sheetHeight}px`).
- `src/lib/resumeTemplates.tsx` (MODIFIED)
  - Added dynamic `--page-h` and `min-height` expansion in `ResumePreview`.
  - Added custom section and project handlers to `CenteredSerifPreview` and `IvyLeaguePreview`.
  - Enhanced section `margin-top` and heading padding in `sectionCss`.
  - Added `.no-bullet` and `.list-none` CSS rules for clean bullet hiding.
  - Linked `onAddLineBelow` and `onDuplicateLine` in context menu.
- `src/components/ResumeContextMenu.tsx` (MODIFIED)
  - Added "Add Bullet Point Below" button.
  - Updated `toggleBulletPoint` to add `.no-bullet` class to list items.
- `src/components/AnalyzeProgress.tsx` (MODIFIED)
  - Added accessible `DialogTitle` and `DialogDescription`.
- `src/components/TemplatePreferencesWizard.tsx` (MODIFIED)
  - Added accessible `DialogTitle` and `DialogDescription`.
- `src/components/TemplateSwitcherModal.tsx` (MODIFIED)
  - Added accessible `DialogDescription`.
