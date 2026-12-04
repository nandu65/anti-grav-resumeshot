# Export Architecture and Technical Findings

- **Primary Local PDF Path:** `PaginatedDocumentLayout` (`src/lib/export/documentLayoutModel.ts`) -> `generateNativeVectorPdf` (`src/lib/export/nativePdfExporter.ts` using `jsPDF`). Replaces the previous `html2canvas` rasterized image fallback so client-side PDFs are 100% searchable vector documents.
- **Serverless Chrome Path:** `/api/export-pdf` (`api/export-pdf.ts`) remains supported when deployed on Vercel.
- **Editable DOCX Path:** `buildResumeDocument` / `buildResumeDocxBody` (`src/lib/docxExport.ts`) + `TEMPLATE_DOCX_CONFIGS` (`src/lib/docxConfig.ts`) covering all 35 templates.
- **Plain Text & Markdown:** `buildResumeText` and `buildResumeMarkdown` in `src/lib/resumeTemplates.tsx`.
