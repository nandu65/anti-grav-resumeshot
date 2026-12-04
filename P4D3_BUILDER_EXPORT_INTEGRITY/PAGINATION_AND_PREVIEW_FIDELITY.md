# P4D.3 — Pagination & Preview Fidelity

## 1. Sidebar Dark Pagination Correction

- **Before (P4D.2):** `p4d2_sidebar-dark_preview_1440.png` showed `~76 Pages (Overflow)` due to `ResumePreview` placing `renderStaticCustomSections` below `SidebarDarkPreview` (`minHeight: var(--page-h)`) without resetting `--page-h` before `getTrueContentBottom`.
- **After (P4D.3):** `screenshots/p4d3_sidebar-dark_preview_1440.png` shows **`1 Page Layout`**, matching the 1-page exported PDF (`downloads/p4d3_sidebar-dark.pdf`), with `8.9 CGPA · Pursuing`, `8.7 CGPA`, `95.2%`, `94.6%`, `LinkedIn: linkedin.com/in/aarav-synth`, `Leadership`, and `Positions of Responsibility` all visible.
- **Multi-Page Layout Engine Tests (`atsEngineV4P4D3.test.ts` test 2):**
  - `sidebar-dark` short 1-page (A4 & Letter): `1` page.
  - `sidebar-dark` 2-page fixture (A4): `2`–`3` pages.
  - `sidebar-dark` dense 3-page fixture (A4): `3`–`5` pages.
  - `modern`, `teal-left`, `photo-header` short 1-page (A4): `1` page.

## 2. Template Heading Fidelity & Known Limitations

- Template-specific headings (`Profile Summary`, `Academic Qualifications`, `Summer Internships & Work Experience`, `Academic Projects & Case Competitions`, `Positions of Responsibility`, `Research Interests & Profile`, `Research Projects & Grants`, etc.) now survive in both `documentLayoutModel.ts` (PDF) and `docxExport.ts` (DOCX).
- **Disclosed Renderer Limitation:** Local browser PDF exports (when `/api/export-pdf` headless Chrome is unavailable) use the native vector jsPDF renderer (`nativePdfExporter.ts` + `documentLayoutModel.ts`), which preserves structure, tables, colors, typography, and searchable text rather than pixel-identical HTML/CSS flexbox/grid styling from DOM previews.
