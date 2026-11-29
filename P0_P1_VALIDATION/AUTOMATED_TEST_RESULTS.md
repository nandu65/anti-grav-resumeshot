# ResumeShot — Automated Test Results & Verification Suite

**Execution Environment:** Windows PowerShell / Node.js v20.x  
**Branch:** `p0-p1-implementation`  
**Date of Run:** November 29, 2026 18:44:15 IST  
**Overall Status:** **100% PASSED (61/61 Tests Across 10 Test Files)**

---

## 1. Test Suite Summary Table

| Test Suite / File | Test Focus | Tests | Status | Duration |
| :--- | :--- | :---: | :---: | :---: |
| `src/test/securityAndRbac.test.ts` | SEC-01 RLS grants, SEC-02 RBAC & bootstrap lockout, SEC-03 rate limiting & retention | 10 | **PASSED** | 34ms |
| `src/test/urlScraperSsrf.test.ts` | NET-01 SSRF filters (RFC1918, metadata, loopback, IPv6, TLDs, 2MB cap) | 7 | **PASSED** | 59ms |
| `src/test/atsConsistencyComprehensive.test.ts`| ATS-01 determinism, boundary clamping, empty inputs, stuffing, special chars | 9 | **PASSED** | 61ms |
| `src/test/exportAndTemplatesComprehensive.test.ts`| EXP-01/BLD-01: 29 templates, custom sections, reading order, 1-4 pages, A4 | 7 | **PASSED** | 79ms |
| `src/test/resumeIntegrity.test.ts` | Data schema integrity, custom sections, contact info, settings normalization | 6 | **PASSED** | 83ms |
| `src/test/e2e/exportIntegrity.test.ts` | End-to-end export integrity, HTML-to-PDF mock, DOCX builder verification | 6 | **PASSED** | 249ms |
| `src/test/resumeParser.test.ts` | Resume text parsing, skills extraction, experience recognition, date formats | 6 | **PASSED** | 72ms |
| `src/test/contextMenuAndLineMove.test.ts`| Builder context menu actions, line nudging, bullet addition and toggles | 7 | **PASSED** | 16ms |
| `src/test/autosave.test.ts` | Autosave debouncing, local storage synchronization, state persistence | 2 | **PASSED** | 104ms |
| `src/test/example.test.ts` | Baseline environment and test runner sanity check | 1 | **PASSED** | 11ms |
| **TOTAL** | **10 Test Files** | **61** | **ALL PASSED** | **7.66s** |

---

## 2. Raw Vitest Execution Log

```text
> vite_react_shadcn_ts@0.0.0 test
> vitest run

 RUN  v3.2.4 C:/Users/Nandu Naidu/Downloads/resumetailor1-main

 ✓ src/test/example.test.ts (1 test) 11ms
 ✓ src/test/securityAndRbac.test.ts (10 tests) 34ms
 ✓ src/test/urlScraperSsrf.test.ts (7 tests) 59ms
 ✓ src/test/atsConsistencyComprehensive.test.ts (9 tests) 61ms
 ✓ src/test/resumeParser.test.ts (6 tests) 72ms
 ✓ src/test/autosave.test.ts (2 tests) 104ms
 ✓ src/test/contextMenuAndLineMove.test.ts (7 tests) 16ms
 ✓ src/test/e2e/exportIntegrity.test.ts (6 tests) 249ms
 ✓ src/test/exportAndTemplatesComprehensive.test.ts (7 tests) 79ms
 ✓ src/test/resumeIntegrity.test.ts (6 tests) 83ms

 Test Files  10 passed (10)
      Tests  61 passed (61)
   Start at  18:44:15
   Duration  7.66s (transform 3.23s, setup 3.63s, collect 14.64s, tests 769ms, environment 18.92s, prepare 14.88s)
```

---

## 3. TypeScript Typecheck Verification

```text
> cmd /c npx tsc --noEmit
Exit code: 0
Output: Clean (0 errors, 0 warnings)
```

---

## 4. Production Build Verification

```text
> vite_react_shadcn_ts@0.0.0 build
> vite build

vite v5.4.19 building for production...
transforming...
✓ 3540 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                 2.02 kB │ gzip:   0.67 kB
dist/assets/pdf.worker.min-FHbmGBN0.mjs     1,244.25 kB
dist/assets/index-CrVv9DFV.css                154.15 kB │ gzip:  24.32 kB
dist/assets/tiny-invariant-rWwwx4Y-.js          0.47 kB │ gzip:   0.32 kB
dist/assets/defineProperty-Da_CBLs_.js          0.50 kB │ gzip:   0.34 kB
dist/assets/badge-D7kzd5P9.js                   0.75 kB │ gzip:   0.39 kB
dist/assets/card-DLCpRAxs.js                    1.03 kB │ gzip:   0.40 kB
dist/assets/confetti-BhZdEnYY.js                1.34 kB │ gzip:   0.71 kB
dist/assets/DiffTool-5M8MfjBw.js                2.15 kB │ gzip:   0.85 kB
dist/assets/sheet-CpmiRHTD.js                   2.25 kB │ gzip:   0.89 kB
dist/assets/razorpay-Dhe-ekpv.js                2.52 kB │ gzip:   1.01 kB
dist/assets/select-C-391WwD.js                  3.01 kB │ gzip:   1.09 kB
dist/assets/Refund-IYy0PVLf.js                  3.29 kB │ gzip:   1.23 kB
dist/assets/CoverLetterTool-BZvAo8PS.js         3.42 kB │ gzip:   1.36 kB
dist/assets/SkillGapTool-J2xIsSOH.js            3.49 kB │ gzip:   1.39 kB
dist/assets/Notifications-Dh6ARfir.js           3.53 kB │ gzip:   1.51 kB
dist/assets/CompanyBriefTool-C0-kuX-H.js        3.74 kB │ gzip:   1.28 kB
dist/assets/History-baIX2NVo.js                 4.34 kB │ gzip:   1.82 kB
dist/assets/Terms-De7vJfWX.js                   4.69 kB │ gzip:   1.75 kB
dist/assets/SharePage-BZPqFwqd.js               4.88 kB │ gzip:   1.70 kB
dist/assets/AtsCompareTool-DTYtx0Oq.js          5.53 kB │ gzip:   1.99 kB
dist/assets/Privacy-DxRljrqC.js                 5.63 kB │ gzip:   1.85 kB
dist/assets/DiffView-BCnYOLED.js                6.80 kB │ gzip:   2.64 kB
dist/assets/RecruiterViewTool-D7tqXS20.js       7.14 kB │ gzip:   2.87 kB
dist/assets/docxExport-DcLQYMI3.js             11.06 kB │ gzip:   3.34 kB
dist/assets/KeywordDensityTool-CY4ZUcz3.js     11.63 kB │ gzip:   3.84 kB
dist/assets/Pricing-UdEwx-1-.js                13.78 kB │ gzip:   4.81 kB
dist/assets/Applications-ieQ-ACBo.js           22.62 kB │ gzip:   6.42 kB
dist/assets/Dashboard-BinYP0me.js              23.52 kB │ gzip:   6.75 kB
dist/assets/purify.es-dhnUglUx.js              24.29 kB │ gzip:   9.17 kB
dist/assets/Results-Dv_t4JOU.js                51.70 kB │ gzip:  13.65 kB
dist/assets/index.es-cNMtlfrF.js              150.43 kB │ gzip:  51.54 kB
dist/assets/vendor-react-l-edcJVJ.js          164.41 kB │ gzip:  53.51 kB
dist/assets/vendor-supabase-C7dOFRwv.js       194.47 kB │ gzip:  51.57 kB
dist/assets/vendor-ui-j3QvIx_9.js             207.60 kB │ gzip:  58.90 kB
dist/assets/resumeTemplates-BSCWJ72y.js       304.81 kB │ gzip:  49.34 kB
dist/assets/ResumeBuilder-Bx24_3Rg.js         308.69 kB │ gzip:  76.52 kB
dist/assets/vendor-docx-snENj-Yj.js           356.34 kB │ gzip: 103.12 kB
dist/assets/vendor-pdfjs-DjCFztlx.js          443.82 kB │ gzip: 132.46 kB
dist/assets/Admin-Bm4LffKT.js                 511.88 kB │ gzip: 134.26 kB
dist/assets/vendor-pdf-Db_0IcCJ.js            619.04 kB │ gzip: 184.93 kB
dist/assets/index-D69p3p6a.js                 730.80 kB │ gzip: 193.64 kB
✓ built in 41.92s
```

### Key Build Takeaway
The production bundle successfully splits the Resume Builder page and heavy PDF/DOCX dependencies into dedicated asynchronous chunks (`vendor-docx`, `vendor-pdf`, `vendor-pdfjs`), ensuring instant initial page loads (resolving BLD-04).
