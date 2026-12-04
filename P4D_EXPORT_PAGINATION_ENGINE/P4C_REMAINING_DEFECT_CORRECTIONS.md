# P4C Remaining Defect Corrections

1. **Mobile Preview Tab & Auto-Fit:** Fixed `mobile-preview-btn` in `ResumeBuilder.tsx` to reset `mobilePreviewTab` to `"preview"` and compute `mobileZoom` from `window.innerWidth`. Verified in `p4d_mobile_preview_resume_360.png`.
2. **Radix Accessibility Warnings:** Added `<SheetTitle className="sr-only">` and `<SheetDescription className="sr-only">` to `mobile-preview-sheet`.
3. **Academic Table Duplication:** Fixed `AcademicTablePrimitive` in `templatePrimitives.tsx` to deduplicate specialization/university/location and strip raw pipe-delimited source rows from `Score / Status`.
4. **Unsupported ATS Claims:** Replaced `1 Page (ATS Optimal)` with `1 Page Layout` and `Optimal 1-page layout` with `Fits on 1 page`.
5. **Two-Column DOCX Header Bug:** Fixed `docxExport.ts` line 414 so `header-split` / `header-centered` two-column templates emit candidate name and contact details.
