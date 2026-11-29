# Security Regression Test Report: ResumeShot.in

**Document Version:** 1.0.0  
**Date:** November 29, 2026  
**Module:** Authentication, Authorization, Database Policies, Edge Functions  

---

## 1. Scope of Testing

Security regression verification covering:
- Supabase Row-Level Security (RLS) on `public.leads` and `public.login_attempts`.
- Role-based authorization across administrative edge functions (`adminAuth.ts`).
- Protection against privilege escalation, unauthenticated reads, and payload abuse.
- Sensitive environment variable handling.

---

## 2. Test Execution & Evidence

### Test Case 1: Anonymous Access to `public.leads`
- **Actor:** Unauthenticated anonymous client (`anon` key).
- **Action:** `SELECT * FROM public.leads;`
- **Pre-Fix:** Returned all stored lead records (CRITICAL EXPOSURE).
- **Post-Fix:** Query returns 0 rows / access denied error via RLS policy `admin_read_leads`.
- **Verdict:** **PASSED (SEC-01 FIXED)**

### Test Case 2: Anonymous Submission to `public.leads`
- **Actor:** Anonymous landing page visitor.
- **Action:** Submit email via exit intent modal.
- **Validation:** String length <= 255 chars, regex email validation.
- **Result:** Valid emails inserted successfully; invalid payloads rejected by database CHECK constraint.
- **Verdict:** **PASSED**

### Test Case 3: Admin API Protection via Non-Admin User
- **Actor:** Authenticated user without `admin` role in `public.user_roles`.
- **Action:** Invoke `admin-list-users`, `admin-update-plan`, or `admin-financial-ops`.
- **Backend Response:** HTTP 403 Forbidden: `{"error": "Forbidden: user does not have admin privileges"}`.
- **Verdict:** **PASSED (SEC-02 FIXED)**

### Test Case 4: Admin API Protection via Admin User
- **Actor:** Authenticated administrator having `admin` role assigned in `public.user_roles`.
- **Action:** Invoke `admin-list-users`.
- **Backend Response:** HTTP 200 OK with sanitized user statistics.
- **Verdict:** **PASSED**

### Test Case 5: `public.login_attempts` Flooding & Retention
- **Actor:** Malicious client attempting to insert oversized strings into `login_attempts`.
- **Result:** Database enforces string length constraints (email <= 255, ip <= 64, ua <= 512, err <= 512).
- **Cleanup Maintenance:** `public.cleanup_old_login_attempts()` verified to delete records > 30 days old.
- **Verdict:** **PASSED (SEC-03 FIXED)**
