# Template Export Verification Matrix

- **Artifact:** `artifacts/template_export_matrix_560.json`
- **Scope:** `35 templates × 8 profiles × 2 formats = 560` generated documents (`280` PDF + `280` DOCX), plus deep `pdfjs-dist` + `JSZip` inspection across all 35 templates.
- **Outcome:** `pdfFailures: 0`, `docxFailures: 0`, `35/35` representative templates passed `pdfSearchable: true`, `docxEditable: true`, and `missingRequiredFields: []`.
