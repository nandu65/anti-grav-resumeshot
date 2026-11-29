# PDF & DOCX Export Test Report: ResumeShot.in

**Document Version:** 1.0.0  
**Date:** November 29, 2026  
**Module:** Document Export & Rendering Engine  

---

## 1. Export Mechanisms Audited & Hardened

1. **Headless Chrome Vector Export (`/api/export-pdf`)**: Playwright / Chromium serverless export generating 100% searchable, selectable vector PDFs with embedded font definitions.
2. **Native Browser Vector Print Export (`printResumeVectorPdf`)**: Triggered via `window.print()` with strict `@page { size: A4 portrait; margin: 0; }` and isolated print container `#rs-print-container`. Zero quality loss, 100% selectable text.
3. **Client-side Fallback (`downloadResumePdfFromData` / `jsPDF` + `html2canvas`)**: Multi-page canvas slice export at 300+ DPI.
4. **Structured Word Document Export (`downloadResumeDocx`)**: Pure XML/DOCX generation via `docx` library with standard heading styles and clean bullet hierarchies.
5. **Plaintext (`TXT`) & Markdown (`MD`) Export**: Unadorned text export for ATS direct copy-paste.

---

## 2. Test Cases & Verification Matrix

| Test ID | Format | Scenario | Expected Behavior | Actual Result | Status |
|---|---|---|---|---|---|
| **EXP-01** | PDF | Vector Print Fallback | Browser print dialog opens with exact A4 dimensions, all fonts preserved, selectable text. | Exact match, selectable vector text. | **PASSED** |
| **EXP-02** | PDF | Multi-Page A4 Background | Multi-page export renders Page 2 with 100% solid white background without greyish artifacts. | Full white page 2 background. | **PASSED** |
| **EXP-03** | PDF | Custom Section Retention | Custom section "DISCLOSURE" appears in exported PDF under user-chosen position. | Custom section fully present. | **PASSED** |
| **EXP-04** | DOCX | Section Structure | All core sections (Summary, Experience, Education, Skills, Custom) export into Word document. | Complete section preservation. | **PASSED** |
| **EXP-05** | TXT / MD | ATS Readability | Text extract matches resume content line-by-line without garbled Unicode. | Clean UTF-8 text formatting. | **PASSED** |
| **EXP-06** | PDF | Preview vs Export Fidelity | Margins, fonts, and bullet positioning in export match the editor preview within 1-2px. | Visual layout parity verified. | **PASSED** |
