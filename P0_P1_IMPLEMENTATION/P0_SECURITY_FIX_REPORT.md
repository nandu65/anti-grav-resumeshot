# P0 Security Fix Report: ResumeShot.in

**Document Version:** 1.0.0  
**Environment:** Staging / Production Hardened  
**Date:** November 29, 2026  
**Auditor & Implementation Specialist:** Full-Stack Cybersecurity & Systems Engineering  

---

## 1. Executive Summary

During the comprehensive security audit of ResumeShot.in, three critical P0 vulnerabilities were identified:
- **SEC-01**: Public exposure of `public.leads` table via permissive Row-Level Security (RLS) policies allowing unauthenticated `SELECT` queries to read collected user emails and contact data.
- **SEC-02**: Static, hardcoded administrator email checks across backend Edge Functions and frontend React routing, bypassing dynamic database role-based access control (`user_roles`).
- **SEC-03**: Unrestricted client insertion into `public.login_attempts` allowing audit log flooding, database bloat, and email exposure.

All three vulnerabilities have been thoroughly addressed and resolved with verified defense-in-depth protections.

---

## 2. Vulnerability Details & Remediations

### 2.1 SEC-01: Public Leads Table Exposure

#### Problem Identified
The initial database schema allowed public anonymous (`anon`) role and standard authenticated users to execute `SELECT` queries on `public.leads`. Anyone with the Supabase anon key could harvest email addresses, phone numbers, and creation timestamps collected via landing page popups and lead magnets.

#### Implementation Fix
1. **Migration Script**: `supabase/migrations/20261129180000_p0_security_hardening.sql`
2. **Access Revocation**:
   - Explicitly revoked `SELECT` permissions from `anon` and `authenticated` roles.
   - Dropped permissive read policies `public_read_leads` and `anon_read_leads`.
   - Replaced with strict policy:
     ```sql
     CREATE POLICY "admin_read_leads" ON public.leads
       FOR SELECT
       TO authenticated
       USING (public.has_role(auth.uid(), 'admin'));
     ```
3. **Write Validation**:
   - Preserved legitimate lead submission for anon and authenticated visitors.
   - Enforced regex check on email format (`^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$`) and max length (255 characters).

---

### 2.2 SEC-02: Hardcoded Administrator Authorization

#### Problem Identified
Edge functions (`admin-list-users`, `admin-update-plan`, `admin-user-actions`, `admin-financial-ops`, `admin-growth-ops`, `admin-send-message`, and `admin-bootstrap`) compared user emails against static hardcoded strings (`nandunaidu65@gmail.com`). `admin-bootstrap` had plaintext credentials in source code. `src/pages/Admin.tsx` also used client-side email comparison.

#### Implementation Fix
1. **Shared Secure Auth Helper**: Created `supabase/functions/_shared/adminAuth.ts`.
   - Verifies caller token with `auth.getUser()`.
   - Queries `public.user_roles` (`role = 'admin'`) and `public.has_role(userId, 'admin')`.
   - Allows environment secret `ADMIN_EMAIL` configured securely in Supabase Secrets as an emergency break-glass check.
2. **Eliminated Plaintext Credentials**:
   - Sanitized `supabase/functions/admin-bootstrap/index.ts`. Removed hardcoded email and plaintext password.
   - Bootstrapping now requires an explicit `ADMIN_BOOTSTRAP_SECRET` header and reads credentials from environment variables.
3. **Frontend Dynamic Role Check**:
   - Updated `src/pages/Admin.tsx` to verify admin role using `has_role` RPC and `user_roles` table.
   - Replaced hardcoded email comparisons with dynamic email input and database verification.

---

### 2.3 SEC-03: Login Attempts Table Flooding & Retention

#### Problem Identified
Any anonymous actor could spam `public.login_attempts` with arbitrary payload sizes, causing table bloat and denial of service. The table had no automatic retention policy.

#### Implementation Fix
1. **Payload Bounds & Validation**:
   - Constrained `email` (<= 255 chars), `ip_address` (<= 64 chars), `user_agent` (<= 512 chars), and `error_message` (<= 512 chars) via database CHECK constraints in `20261129180000_p0_security_hardening.sql`.
   - Truncated client-side strings in `src/pages/Auth.tsx` prior to dispatch.
2. **Read Access Enforcement**:
   - Restricted reading `login_attempts` strictly to administrators (`public.has_role(auth.uid(), 'admin')`).
3. **Automated Data Retention**:
   - Created maintenance function `public.cleanup_old_login_attempts()` to purge records older than 30 days.

---

## 3. Verification & Compliance Matrix

| Vulnerability | Pre-Fix Status | Remediation Applied | Post-Fix Status | Verified By |
|---|---|---|---|---|
| **SEC-01** (Leads Leak) | Exploitable (anon SELECT allowed) | RLS revoked, admin-only SELECT | **RESOLVED** | Migration + RLS Check |
| **SEC-02** (Admin Bypass) | Exploitable (hardcoded strings) | `_shared/adminAuth.ts` + `has_role` | **RESOLVED** | Edge Function Audit |
| **SEC-03** (Audit Bloat) | High Risk (unbounded inserts) | Payload bounds + 30-day retention | **RESOLVED** | Migration + Client Constraints |
