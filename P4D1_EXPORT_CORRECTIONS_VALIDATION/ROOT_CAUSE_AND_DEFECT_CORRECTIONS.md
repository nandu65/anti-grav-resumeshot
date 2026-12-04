# Root Cause and Defect Corrections

1. **Education Table Header Misclassified as 5th Entry:** `EDU_TABLE_HEADER_RE` in `src/lib/ats-engine-v2/extraction/resumeExtractor.ts` failed to match `Qualification / Degree ... Institution / University / Board` and standalone column headers. Fixed with `EDU_TABLE_HEADER_RE` and `EDU_STANDALONE_COL_HEADER_RE`.
2. **Missing Experience under `Summer Internships & Work Experience`:** `SECTION_HEADINGS` and `COMPACT_HEADING_ALIASES` in `resumeExtractor.ts` omitted `Summer Internships & Work Experience` and several training headings. Added all variants while preserving internship vs. full-time classification.
3. **Sidebar Dark PDF Overlap:** `documentLayoutModel.ts` marked `sidebar-right` headers as `full` width, drawing across the dark right sidebar; `nativePdfExporter.ts` used estimated header height and lacked unspaced token wrapping and long-date stacking. Fixed all three.
4. **Unicode Substitution & Missing Embedded Font Programs:** Downloaded SIL OFL 1.1 `NotoSans-Regular.ttf` and `NotoSans-Bold.ttf` into `public/fonts/` and embedded them via `addFileToVFS`/`addFont` in `nativePdfExporter.ts`.
5. **Mobile Download Button Overlap & Export Accessibility:** Added `mr-8` to the mobile sheet action group and `aria-label="Export resume"` to the Export button in `ResumeBuilder.tsx`.
