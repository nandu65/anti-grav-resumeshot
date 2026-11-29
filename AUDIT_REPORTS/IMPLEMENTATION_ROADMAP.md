# Prioritized Implementation Roadmap

This roadmap organizes all necessary fixes, enhancements, and competitive additions into prioritized phases from P0 (immediate blockers) to P5 (long-term strategic differentiators).

---

## Roadmap Overview

```mermaid
flowchart LR
    P0["P0: Critical Security & Blocker Fixes"] --> P1["P1: Core Reliability & Dual Engine Sync"]
    P1 --> P2["P2: ATS & AI Precision Enhancements"]
    P2 --> P3["P3: UI/UX & Builder Ergonomics"]
    P3 --> P4["P4: Competitor Feature Parity"]
    P4 --> P5["P5: Enterprise Differentiators"]
```

---

## Phase Breakdown

### P0: Critical Security & Blocker Issues (Immediate / 24-48 Hours)
* **SEC-01**: Fix `public.leads` RLS policy to revoke public `anon` SELECT access and prevent email harvesting.
* **SEC-02**: Remove hardcoded `ADMIN_EMAIL` across `Admin.tsx` and 7 edge functions; switch to `public.user_roles` and environment configuration.
* **SEC-03**: Restrict unthrottled insertions into `public.login_attempts` with IP-based rate limiting or CAPTCHA triggers.
* **DEV-01**: Clean stale `.vite` cache to eliminate crash when booting dev server without `--force`.

### P1: Core Reliability & Pipeline Alignment (Sprint 1)
* **ATS-01**: Harmonize `TryNow.tsx` and `Dashboard.tsx` to use the shared deterministic scoring engine (`computeAtsScore`), eliminating score discrepancies.
* **EXP-01**: Implement native browser vector print fallback (`window.print()` with `@page { size: A4; margin: 0; }`) when serverless PDF generation is offline.
* **A11Y-01**: Fix Radix UI `DialogTitle` and `aria-describedby` missing properties in `TemplatePreferencesWizard.tsx`.

### P2: ATS & AI Accuracy Enhancements (Sprint 2)
* **Taxonomy Expansion**: Expand the static 48-keyword skill taxonomy with dynamic extraction of specialized domains (Finance, Operations, Healthcare, Law).
* **Semantic Bigram Extraction**: Improve multi-word terminology detection (e.g. "cross-functional collaboration", "capital adequacy", "risk mitigation").
* **Client Request Timeouts**: Add explicit 15-second AbortControllers for all Google Gemini API calls to prevent hanging UI spinners during upstream network jitter.

### P3: UI/UX & Resume Builder Improvements (Sprint 3)
* **Custom Section Spacing**: Ensure newly created custom sections render with consistent top margin buffers matching built-in sections.
* **Mobile Form Edit Mode**: Provide a distraction-free mobile editing mode that suppresses live A4 preview until explicitly requested by the user.
* **Keyword Density Visualizer**: Add a visual slider in the builder showing real-time keyword coverage against target JD without navigating away from the editor.

### P4: Competitor Parity Features (Sprint 4)
* **Chrome Browser Extension**: 1-click job posting saver for LinkedIn, Indeed, and Glassdoor directly feeding the Kanban tracker (`/applications`).
* **Repetition & Buzzword Linter**: Highlight overused verbs and passive cliches with smart synonym replacements.
* **Mock Interview Q&A Generator**: Interactive interview prep assistant generating behavioral (STAR) and domain questions from tailored resumes.

### P5: Advanced Enterprise & Long-Term Differentiators (Quarter 2)
* **Shareable Portfolio Web Resumes**: Host responsive public resumes with custom subdomains or custom domains.
* **Multi-Language Resume Localization**: Automatic resume translation maintaining ATS terminology across European and Asian languages.
* **Salary Intelligence & Comp Benchmarking**: Integration with open compensation data matching target role titles and seniority.
