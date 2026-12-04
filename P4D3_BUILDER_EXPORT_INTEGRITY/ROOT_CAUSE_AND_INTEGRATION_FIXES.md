# P4D.3 — Root Cause Analysis & Integration Fixes

## 1. Reproduced P4D.2 Browser Export & Preview Failures

Extracting text directly from `P4D2_FINAL_ROUNDTRIP_CORRECTIONS/downloads/p4d2_*.pdf` and inspecting `p4d2_sidebar-dark_preview_1440.png` confirmed:
- All 5 browser-downloaded PDFs omitted `linkedin.com/in/aarav-synth`, omitted `Pursuing` on `8.9 CGPA`, rendered an empty `LEADERSHIP` heading with zero entries, omitted `Positions of Responsibility`, and replaced template-specific headings (`Academic Qualifications`, `Research Interests & Profile`, etc.) with generic headings (`Education`, `Summary`, etc.).
- `p4d2_sidebar-dark_preview_1440.png` displayed `~76 Pages (Overflow)` for a 1-page resume and omitted academic scores in preview.

## 2. Exact Root Causes & Implemented Fixes

| Defect | Exact Stage & File | Fix Applied |
| :--- | :--- | :--- |
| `LinkedIn` dropped in preview & export | `canonicalV2ToLegacyResumeData` (`builderSchemaV2.ts`) did not populate `links`; `p4cTemplates.tsx`, `documentLayoutModel.ts`, `docxExport.ts` only read `data.links` | Populated deduplicated `links` in `canonicalV2ToLegacyResumeData` and read both `links` and `linkedin`/`github`/`portfolio` in `p4cTemplates.tsx`, `documentLayoutModel.ts`, `docxExport.ts` |
| `Pursuing` stripped in PDF/DOCX | `builderSchemaV2.ts` line 386 tested `ed.details` (which already contained `"Pursuing"`), omitting `"Pursuing"` from `scoreParts`; `documentLayoutModel.ts` & `docxExport.ts` ignored `ed.status` | Tested `baseScore` in `builderSchemaV2.ts`; added `ed.status === "pursuing"` check in `documentLayoutModel.ts` and `docxExport.ts` |
| Empty `LEADERSHIP` & lost `Positions of Responsibility` | `builderSchemaV2.ts` mapped `leadership` into `customSections` with `items` (missing `bullets`), `migrateLegacyResumeToV2` hardcoded `leadership: []` and ignored `customSections[].bullets`, and `documentLayoutModel.ts` line 503 used `&&` instead of `items.length === 0` | Mapped `leadership` cleanly in both directions, preserved `customSections` `bullets`+`items`, and guarded empty custom sections (`items.length === 0`) in `documentLayoutModel.ts` & `docxExport.ts` |
| `Sidebar Dark` ~76-page loop | `ResumePreview` (`resumeTemplates.tsx`) placed `renderStaticCustomSections` below `{inner}` (`minHeight: var(--page-h)`) while `PagedSheet`/`ResumePreview` failed to reset `--page-h` before `getTrueContentBottom` | Reset `--page-h` before measurement, rendered unplaced `customSections` inside `SidebarDarkPreview`'s main column, and removed `sidebar-dark` from the out-of-flow bottom block |
| `Sidebar Dark` missing GPA/scores | `SidebarDarkPreview` (`resumeTemplates.tsx`) did not render `e.details` / `e.gpa` / `Pursuing` | Rendered `scoreLine` under school & dates in `SidebarDarkPreview` |
| Generic export headings | `documentLayoutModel.ts` & `docxExport.ts` bypassed P4C template headings | Added `TEMPLATE_DEFAULT_SECTION_TITLES` & `resolveTemplateSectionTitle` in `templateRegistryV2.ts`; wired into `documentLayoutModel.ts` & `docxExport.ts`, plus `resumeExtractor.ts` round-trip heading recognition |
