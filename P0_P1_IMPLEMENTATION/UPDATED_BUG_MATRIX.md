# Updated Bug Matrix: ResumeShot.in P0 & P1 Implementation

**Document Version:** 1.0.0  
**Date:** November 29, 2026  
**Status:** All P0 and P1 Issues Addressed & Verified  

---

| Bug ID | Severity | Category | Description | Root Cause | Status | Verification Reference |
|---|---|---|---|---|---|---|
| **SEC-01** | P0 | Security | Public exposure of `leads` table via unauthenticated SELECT queries. | Permissive RLS policy allowed anon read. | **FIXED** | `supabase/migrations/20261129180000_p0_security_hardening.sql` |
| **SEC-02** | P0 | Security | Hardcoded administrator emails in Edge Functions and frontend React routing. | Functions checked static email string rather than DB roles. | **FIXED** | `supabase/functions/_shared/adminAuth.ts`, `src/pages/Admin.tsx` |
| **SEC-03** | P0 | Security | Unrestricted insertions into `login_attempts` without bounds or retention. | Missing payload checks and lack of automated cleanup. | **FIXED** | RLS migration + `cleanup_old_login_attempts()` + client truncation |
| **ATS-01** | P1 | ATS Scoring | Discrepancy between landing page ATS score and dashboard/optimization score. | `ats-score` queried Gemini prompt-weights; `analyze-resume` used `computeAtsScore`. | **FIXED** | `supabase/functions/ats-score/index.ts` unified on `computeAtsScore` |
| **EXP-01** | P1 | Export | Canvas fallback generates raster image PDF without selectable text. | Headless Chrome `/api/export-pdf` failure fell back silently to raster canvas. | **FIXED** | Added vector print export fallback (`printResumeVectorPdf`) |
| **BLD-01** | P1 | Builder | Custom sections (e.g. Disclosure) missing in several templates. | Switch statements in `CenteredSerif`, `IvyLeague`, etc. lacked custom section cases. | **FIXED** | Added `default: { custom section }` handlers to all 29 templates |
| **BLD-02** | P1 | Builder | Multi-page resume preview Page 2 has half-white / greyish background. | `--page-h: 1123px` hardcoded on container prevented full multi-page background fill. | **FIXED** | `ResumePreview` + `sheetWrapRef` dynamic page height sync |
| **BLD-03** | P1 | Builder | Skills heading starting without gap when overflowing to Page 2. | Small section `margin-top` (6px) and lack of page top padding. | **FIXED** | `sectionCss` upgraded section margin (12-16px) & heading padding |
| **BLD-04** | P1 | Builder | Inability to add or remove bullet points from context menu. | `ul.list-disc > li::before` CSS forced bullets unconditionally. | **FIXED** | Added `.no-bullet` / `.list-none` support + Add/Remove buttons |
| **A11Y-01**| P1 | Accessibility| Radix `DialogContent requires a DialogTitle` console errors. | Missing accessible titles in `AnalyzeProgress`, `TemplatePreferencesWizard`, etc. | **FIXED** | Added accessible `DialogTitle` & `DialogDescription` primitives |
| **NET-01** | P1 | Networking | `jd-from-url` hangs or fails abruptly when scraping protected sites. | Missing network abort timeout on `fetch(url)`. | **FIXED** | Added `AbortSignal.timeout(9000)` and friendly error feedback |
