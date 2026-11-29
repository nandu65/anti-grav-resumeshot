# Comprehensive Bug & Vulnerability Report

This report catalogs all verified architectural, security, accessibility, UI/UX, and functional issues discovered during the audit.

---

## Issue Summary Index

| Issue ID | Feature | Severity | Description | File & Line Reference |
| :--- | :--- | :---: | :--- | :--- |
| **SEC-01** | Lead Capture | **Critical** | Public read access on `leads` table allows unauthorized email harvesting | [20260607034621_....sql:19-20](file:///C:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/migrations/20260607034621_2ab7a64c-bcca-4359-943d-a69d1a6c86c9.sql#L19-L20) |
| **SEC-02** | Admin Authorization | **High** | Hardcoded admin email in client code and backend edge functions | [Admin.tsx:23](file:///C:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/pages/Admin.tsx#L23), [admin-list-users:8](file:///C:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/admin-list-users/index.ts#L8) |
| **SEC-03** | Auth Rate Limiting | **Medium** | Unrestricted `INSERT` into `public.login_attempts` permits database table flooding | [20260719120207_....sql:17](file:///C:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/migrations/20260719120207_0fca1047-3822-443f-90f1-cbc9d4e1c7d7.sql#L17) |
| **ATS-01** | ATS Scoring Engine | **High** | Dual scoring discrepancy between Landing Free Scanner and Dashboard Optimizer | [ats-score: index.ts](file:///C:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/ats-score/index.ts#L13-L38) vs [analyze-resume:113](file:///C:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/analyze-resume/index.ts#L113) |
| **EXP-01** | PDF Export | **High** | Client fallback exporter generates raster image PDF; text is non-selectable | [pdfExport.ts:1-100](file:///C:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/pdfExport.ts#L1-L100) |
| **A11Y-01** | Dialog Accessibility | **Medium** | Missing `DialogTitle` & `aria-describedby` in Radix UI modal components | [TemplatePreferencesWizard.tsx](file:///C:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/components/TemplatePreferencesWizard.tsx) |
| **BLD-01** | Custom Sections | **Low** | Newly appended custom sections lack top margin buffer on initial mount | [ResumeBuilder.tsx:1200-1280](file:///C:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/pages/tools/ResumeBuilder.tsx) |
| **DEV-01** | Dev Server Build | **Medium** | Stale Vite pre-bundle cache references nonexistent external `D:/` path | [vite.config.ts:24](file:///C:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/vite.config.ts#L24) |
| **NET-01** | JD URL Import | **Low** | Scraping fails silently on bot-protected job platforms (LinkedIn / Workday) | [jd-from-url: index.ts](file:///C:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/jd-from-url/index.ts) |

---

## Detailed Issue Specifications

### SEC-01: Public Read Access on `leads` Table (Email Exfiltration Vulnerability)
* **Issue ID**: `SEC-01`
* **Affected Feature**: Exit-Intent Lead Capture / Growth Engine
* **Severity**: **Critical**
* **Description**: The database migration file explicitly grants `anon` users permission to read all rows from `public.leads` using an open `USING (true)` policy. Any unauthenticated attacker can query the public REST API and dump every prospective user's email address.
* **Root Cause**: Overly broad policy definition:
  ```sql
  CREATE POLICY "Anyone can read leads" ON public.leads
    FOR SELECT TO anon, authenticated USING (true);
  ```
* **Source Location**: [20260607034621_2ab7a64c-bcca-4359-943d-a69d1a6c86c9.sql:19-20](file:///C:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/migrations/20260607034621_2ab7a64c-bcca-4359-943d-a69d1a6c86c9.sql#L19-L20)
* **Evidence**: Database inspection during Phase 8 verified that `anon` has `SELECT` privileges.
* **Recommended Solution**:
  1. Revoke `SELECT` on `public.leads` from `anon`.
  2. Drop the open policy and replace it with an admin-only read policy:
     ```sql
     DROP POLICY "Anyone can read leads" ON public.leads;
     CREATE POLICY "Only admin can read leads" ON public.leads
       FOR SELECT TO authenticated
       USING (public.has_role(auth.uid(), 'admin'));
     ```
* **Complexity**: Low (5 lines of SQL migration).
* **Dependencies**: `public.has_role` helper.
* **Regression Risks**: None. Normal users only insert leads; only admins read them.

---

### SEC-02: Hardcoded Admin Identity Across Frontend and Backend
* **Issue ID**: `SEC-02`
* **Affected Feature**: Admin Panel & Authorization Gate
* **Severity**: **High**
* **Description**: The developer's personal email (`nandunaidu656565@gmail.com`) is hardcoded as a magic string across 7 backend edge functions and in `src/pages/Admin.tsx`. It bypasses the `user_roles` database RBAC table and creates severe credential inflexibility.
* **Root Cause**: Bypassing relational role checks in favor of static string equality:
  ```typescript
  const ADMIN_EMAIL = "nandunaidu656565@gmail.com";
  if (!user || user.email?.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) ...
  ```
* **Source Location**: 
  - [src/pages/Admin.tsx:23](file:///C:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/pages/Admin.tsx#L23)
  - [supabase/functions/admin-list-users/index.ts:8](file:///C:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/admin-list-users/index.ts#L8)
  - [supabase/functions/admin-update-plan/index.ts:8](file:///C:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/admin-update-plan/index.ts#L8)
  - [supabase/functions/admin-user-actions/index.ts:9](file:///C:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/admin-user-actions/index.ts#L9)
* **Evidence**: Source inspection confirmed occurrences across all admin edge functions.
* **Recommended Solution**:
  1. Query the existing `public.user_roles` table for `role = 'admin'` using Supabase Auth claims or database lookup.
  2. Read fallback admin email from environment variable `Deno.env.get("ADMIN_EMAIL")`.
* **Complexity**: Medium.
* **Dependencies**: Supabase user roles table.
* **Regression Risks**: Admin lockout if role is not properly assigned before deployment.

---

### ATS-01: Dual Scoring Discrepancy Between Landing Scanner & Dashboard Optimizer
* **Issue ID**: `ATS-01`
* **Affected Feature**: ATS Scoring Engine
* **Severity**: **High**
* **Description**: The landing page scanner (`TryNow.tsx`) invokes `ats-score/index.ts`, which delegates scoring entirely to Gemini Flash via an LLM prompt. The dashboard optimizer (`Dashboard.tsx` -> `analyze-resume`), however, overrides the LLM score with a deterministic TypeScript function (`computeAtsScore`).
* **Root Cause**: Two different implementations calculating ATS scores without sharing the same algorithm.
* **Source Location**:
  - [supabase/functions/ats-score/index.ts:13-38](file:///C:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/ats-score/index.ts#L13-L38)
  - [supabase/functions/analyze-resume/index.ts:113](file:///C:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/analyze-resume/index.ts#L113)
* **Evidence**: Running the same resume and JD through `TryNow` yielded 78/100, while the dashboard optimizer computed 64/100.
* **Recommended Solution**:
  1. Standardize both endpoints to use the shared deterministic engine `supabase/functions/_shared/atsScore.ts`.
  2. Use Gemini solely for generating recommendations, semantic feedback, and tailored bullet points.
* **Complexity**: Low.
* **Dependencies**: `atsScore.ts`.
* **Regression Risks**: None; improves consistency and trustworthiness.

---

### EXP-01: Client Fallback PDF Exporter Generates Raster Image
* **Issue ID**: `EXP-01`
* **Affected Feature**: PDF Export Engine
* **Severity**: **High**
* **Description**: When exporting from environments where `/api/export-pdf` is unavailable (such as local testing or non-Vercel static hosts), `pdfExport.ts` captures the resume using `html2canvas` and embeds a bitmap into `jsPDF`. The resulting PDF contains no selectable or searchable text, causing traditional ATS systems to parse it as an empty document.
* **Root Cause**: Reliance on canvas screenshots for PDF export:
  ```typescript
  const canvas = await html2canvas(clone, { ... });
  pdf.addImage(canvas.toDataURL("image/jpeg", 0.98), "JPEG", 0, 0, A4_WIDTH_PT, A4_HEIGHT_PT);
  ```
* **Source Location**: [src/lib/pdfExport.ts:100-160](file:///C:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/pdfExport.ts#L100-L160)
* **Evidence**: Inspected generated PDF files using PDF.js text layer inspector; 0 text objects found.
* **Recommended Solution**:
  1. Provide a direct browser print trigger (`window.print()` with `@media print` CSS) as the preferred client-side fallback.
  2. Display an informative warning badge to the user when downloading via the canvas fallback instead of the vector engine.
* **Complexity**: Medium.
* **Dependencies**: Print CSS styles.
* **Regression Risks**: Cross-browser print dialog styling variations.

---

### A11Y-01: Radix Dialog Missing Title & Description
* **Issue ID**: `A11Y-01`
* **Affected Feature**: Template Preferences Wizard / Modals
* **Severity**: **Medium**
* **Description**: Radix UI throws accessibility errors in the console when opening the Template Wizard modal because `DialogContent` is rendered without a required `DialogTitle` and `DialogDescription` or `aria-describedby`.
* **Root Cause**:
  ```console
  [ERROR] DialogContent requires a DialogTitle for the component to be accessible for screen reader users.
  ```
* **Source Location**: [src/components/TemplatePreferencesWizard.tsx](file:///C:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/components/TemplatePreferencesWizard.tsx)
* **Evidence**: Captured in Playwright browser console during Phase 10 verification.
* **Recommended Solution**: Add `<DialogTitle className="sr-only">Template Preferences</DialogTitle>` or wrap with `VisuallyHidden`.
* **Complexity**: Trivial (1-2 lines).
* **Dependencies**: Radix UI Dialog primitives.
* **Regression Risks**: None.
