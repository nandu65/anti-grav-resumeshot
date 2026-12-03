# P4B Remaining Defect Corrections

## 1. Preview Fit Clipping with Formatting Panel Open
- **Root Cause:** `useEffect` attaching `ResizeObserver` to `previewContainerRef.current` in `ResumeBuilder.tsx` had `[]` dependencies and never attached when transitioning from starter mode to editor mode.
- **Fix:** Updated dependency array to `[starter, isEditorCollapsed, showFormattingPanel, template]`, added `computePreviewFitScale` in `src/lib/builder/previewLayout.ts` accounting for padding/scrollbars/paper size, and added a desktop Formatting panel toggle (`toggle-formatting-panel`).
- **Evidence:** `fitOpenCheck` in Playwright: `ok: true, vpWidth: 491, sheetVisualWidth: 441, clippedPx: 0`.

## 2. Import Reconciliation False Unassigned Lines
- **Root Cause:** Exact-line matching missed pipe-separated contact headers, normalized education fields, and structural headings.
- **Fix:** Expanded `SourceLineDisposition` in `importReconciliation.ts` with `structural_heading`, `partially_imported`, and `duplicate_source`, tokenized `[|•·\t]` segments, and indexed all canonical fields.

## 3. Mobile Toolbar Overflow & Missing Mobile Format/Zoom
- **Fix:** Added `flex-wrap` on the top editor toolbar and upgraded `mobile-preview-sheet` with `Preview`/`Format` tabs and zoom `-`/`+` controls. Verified `overflow: false` at `360px` and `390px`.

## 4. Custom Section Drops in 5 Legacy Templates
- **Fix:** Added generic `renderStaticCustomSections` fallback in `ResumePreview` for `sidebar-dark`, `photo-header`, `banner-photo`, `teal-left`, and `tech-dark`.
