# PDF Geometry and Overlap Validation

**Artifact:** `artifacts/sidebar_dark_geometry_report.json`
**Sample:** `samples/corrected_sidebar_dark_multipage.pdf`
- `validateExportedPdf` in `src/lib/export/documentValidator.ts` inspects `pdfjs-dist` text item transforms and widths across every page.
- **Results on Long-Text Sidebar Dark Stress Fixture:** `passed: true`, `outOfPageBoundsCount: 0`, `overlapCount: 0`, `blankPageCount: 0`, `sidebarOverflowCount: 0`.
