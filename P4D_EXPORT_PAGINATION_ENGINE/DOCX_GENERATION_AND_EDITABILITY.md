# DOCX Generation and Editability

- **Modules:** `src/lib/docxExport.ts`, `src/lib/docxConfig.ts`
- **Coverage:** All 35 templates mapped in `TEMPLATE_DOCX_CONFIGS`.
- **Academic Tables:** `indian-mba-placement`, `indian-fresher`, and `christ-template` emit native Word `<w:tbl>` academic qualification tables with `tableHeader: true` and `cantSplit: true`.
- **OOXML Inspection:** Validated via `JSZip` (`validZip: true`, `hasDocumentXml: true`, `hasNumberingXml: true`, `embeddedImageCount: 0`, exact `<w:pgSz>` for A4 and US Letter).
