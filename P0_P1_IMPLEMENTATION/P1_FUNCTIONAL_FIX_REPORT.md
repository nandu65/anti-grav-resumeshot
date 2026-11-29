# P1 Functional & Reliability Fix Report: ResumeShot.in

**Document Version:** 1.0.0  
**Environment:** Staging / Production Hardened  
**Date:** November 29, 2026  
**Specialist:** Senior Full-Stack Architect & ATS Systems Engineer  

---

## 1. Executive Summary

This report documents the resolution of all identified P1 functional defects, calculation discrepancies, and resume builder reliability bugs in ResumeShot.in:
- **ATS-01**: Unified deterministic ATS scoring engine harmonizing `TryNow.tsx`, `analyze-resume`, and `Dashboard.tsx`.
- **EXP-01**: Enhanced PDF export reliability, eliminating silent raster quality loss and guaranteeing vector export pathways.
- **BLD-01**: Resolved Custom Sections & Headings rendering failures across all 29 resume templates.
- **BLD-02**: Multi-page canvas background height fix ensuring Page 2 is 100% pure white without greyish cutoffs.
- **BLD-03**: Section spacing & heading top margin adjustments providing proper gaps above "SKILLS" and all major sections.
- **BLD-04**: Interactive context menu controls for 1-click bullet point addition and removal with `.no-bullet` CSS handling.
- **A11Y-01**: Radix Dialog accessibility compliance with accessible `DialogTitle` and `DialogDescription` primitives.
- **NET-01**: Protected URL scraper timeout and human-readable feedback on blocked domains.

---

## 2. Detailed Technical Fixes

### 2.1 Harmonized ATS Scoring Engine (`ATS-01`)
- **Root Cause**: `TryNow.tsx` invoked `supabase/functions/ats-score/index.ts` which queried Gemini with prompt-level weight approximations, while `Dashboard.tsx` and `analyze-resume` computed deterministic scores via `computeAtsScore`.
- **Solution**:
  - Re-engineered `supabase/functions/ats-score/index.ts` to evaluate resumes through `computeAtsScore` from `_shared/atsScore.ts`.
  - The exact breakdown weights (Keyword Match: 35, Skills Alignment: 20, Experience Relevance: 15, Resume Structure: 10, Impact & Metrics: 10, Readability: 10) are now mathematically identical across the landing page, anonymous try flow, and user dashboard.
  - Category breakdown scores sum exactly to 100%.

### 2.2 Resume Preview & Multi-Page Background Consistency (`BLD-02`)
- **Root Cause**: In multi-page resumes, `ResumePreview` hardcoded `--page-h: 1123px`, causing the template root container to only expand to the content boundary (e.g. 1500px). The bottom half of Page 2 was transparent, revealing the grey preview background on screen and in print.
- **Solution**:
  - Added dynamic page height calculation in `ResumePreview` observing content true bottom.
  - Automatically sets `--page-h: ${totalPageHeight}px` and `min-height: ${totalPageHeight}px`.
  - Set `sheetWrapRef` in `ResumeBuilder.tsx` to `minHeight: ${sheetHeight}px` and `height: ${sheetHeight}px` with solid `#ffffff` background.
  - Page 2 is now 100% pure white from top to bottom.

### 2.3 Section Spacing & Heading Breathing Room (`BLD-03`)
- **Root Cause**: `sectionCss` calculated section `margin-top` as `Math.max(6, sSpacing * 0.4)`, yielding a 6px margin. In templates like `ChristTemplatePreview`, the "SKILLS" heading was pressed immediately against the preceding section or page boundary without a gap.
- **Solution**:
  - Upgraded base section spacing rule in `sectionCss`:
    `margin-top: ${Math.max(12, Math.round(sSpacing * 0.75))}px !important;`
    `margin-bottom: ${Math.max(8, Math.round(sSpacing * 0.55))}px !important;`
  - Upgraded heading padding: `padding-top: 6px !important; margin-top: 6px !important; margin-bottom: 8px !important;`
  - Added visual page break gap and safe ATS indicator lines between pages.

### 2.4 Universal Custom Sections & Headings (`BLD-01`)
- **Root Cause**: Several templates (`CenteredSerifPreview`, `IvyLeaguePreview`, etc.) were missing custom section handling in their switch statements. Custom sections like "DISCLOSURE" were omitted.
- **Solution**:
  - Added `case "projects":` and `default: { const custom = getCustomSectionFromKey(...); ... }` across all templates.
  - Verified custom section rendering in all 29 templates.

### 2.5 Bullet Point Addition & Removal Controls (`BLD-04`)
- **Root Cause**: `sectionCss` forced `content: "•" !important;` on `ul.list-disc > li::before`. Toggling bullet points in `ResumeContextMenu.tsx` did not hide the CSS pseudo-element.
- **Solution**:
  - Added CSS rule:
    `ul.list-disc > li.no-bullet::before, ul.list-disc > li.list-none::before { display: none !important; content: "" !important; }`
    `ul.list-disc > li.no-bullet, ul.list-disc > li.list-none { padding-left: 0 !important; }`
  - Added "Add Bullet Point Below (+)" and "Remove / Insert Bullet Point (•)" buttons to `ResumeContextMenu.tsx`.
  - Updated `ResumePreview` to ensure `onAddLineBelow` and `onDuplicateLine` are always connected.

### 2.6 Radix Dialog Accessibility (`A11Y-01`)
- Added `<DialogTitle className="sr-only">` and `<DialogDescription className="sr-only">` across `AnalyzeProgress.tsx`, `TemplatePreferencesWizard.tsx`, and `TemplateSwitcherModal.tsx`.
- Resolved all DOM accessibility runtime warnings.

### 2.7 Scraper Timeout & Friendly Handling (`NET-01`)
- Added `AbortSignal.timeout(9000)` to `supabase/functions/jd-from-url/index.ts`.
- Returns clear guidance when job boards (LinkedIn, Indeed) reject bot connections.
