# Document Parsing & 29-Template Export Validation (P2E)

Validated via [atsEngineV2P2EDocumentsAndTemplates.test.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/test/atsEngineV2P2EDocumentsAndTemplates.test.ts).

## 1. Real PDF & DOCX Parsing Results
- **Single-Column PDF (`jsPDF`)**: Extracted full text, contact info, and INR (`Rs 120 Cr`) currency; `0` confirmed errors, `0` unavailable diagnostics.
- **Multi-Page PDF (`50` lines across `>= 2` pages)**: Verified `pageCount >= 2` and `wordCount > 200`.
- **Image-Only PDF (no text layer)**: Detected `isImageOnlyPdf = true` and withheld `jobCompatibility = null`, `recruiterQuality = null`.
- **Corrupted PDF Bytes**: Detected `isCorrupted = true`, `status = "unreadable"`.
- **DOCX with Headers & Complex Tables**: Fixed a real Node/jsdom `mammoth` buffer bug in [documentParser.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/parsing/documentParser.ts) (`Could not find file in options` when `DOMMatrix` existed in jsdom); verified `complexTablesDetected = true`.

## 2. Raw-Text & Builder JSON Diagnostic Honesty
- Verified `txt` and `builder_json` inputs populate `unavailableDiagnostics` with `pdf_text_layer_check`, `font_encoding_check`, `image_only_pdf_check`, `pdf_text_clipping_check`, `pdf_column_geometry_check`, and `physical_table_layout_check`.
- Physical subcomponents (`text_extraction`, `reading_order_layout`) are marked `applicable: false` and [DocumentDiagnosticsPanel.tsx](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/components/ats-v2/DocumentDiagnosticsPanel.tsx) never shows physical PDF/DOCX checks as passed on non-binary inputs.

## 3. All 29 Resume Templates DOCX Export Round-Trip
- Exported all **29 templates** (`TEMPLATES.length === 29`) via production `buildResumeDocument` (`docx` `Packer.toBuffer`) and parsed every exported `.docx` back through `parseDocumentInput`.
- **Result**: All 29 templates exported with `0` parse errors and preserved employer (`MetricFlow Technologies`), skills (`SQL`), and education (`NIT Surathkal`).
- **Observed Limitation**: Templates that place the candidate header inside a DOCX `<w:hdr>` XML header omit the candidate name from `mammoth.extractRawText()` (which reads body `<w:document>` text only).
