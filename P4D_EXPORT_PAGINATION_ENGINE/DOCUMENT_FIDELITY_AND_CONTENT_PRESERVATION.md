# Document Fidelity and Content Preservation

- **Validator:** `src/lib/export/documentValidator.ts` (`validateExportedPdf` via `pdfjs-dist`, `validateExportedDocx` via `JSZip`).
- **Safe Auto-Fit:** `src/lib/autoFitToOnePage.ts` enforces readable limits (`fontSize >= 9.5pt`, `lineSpacing >= 1.15`), never deletes content, and sets `recommendMultiPage: true` when overflow exceeds `320px`.
- **Hidden Sections:** Respected consistently across `documentLayoutModel.ts` and `docxExport.ts`.
