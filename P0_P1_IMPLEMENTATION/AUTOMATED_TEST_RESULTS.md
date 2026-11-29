# Automated Test Results: ResumeShot.in

**Document Version:** 1.0.0  
**Date:** November 29, 2026  
**Test Runner:** Vitest v3.2.4 + TypeScript v5.5.3 + Vite v5.4.19  

---

## 1. Automated Unit & Integration Suite Summary

```
 RUN  v3.2.4 C:/Users/Nandu Naidu/Downloads/resumetailor1-main

 ✓ src/test/example.test.ts (1 test) 3ms
 ✓ src/test/resumeParser.test.ts (6 tests) 19ms
 ✓ src/test/autosave.test.ts (2 tests) 63ms
 ✓ src/test/contextMenuAndLineMove.test.ts (7 tests) 74ms
 ✓ src/test/e2e/exportIntegrity.test.ts (6 tests) 306ms
 ✓ src/test/resumeIntegrity.test.ts (6 tests) 90ms

 Test Files  6 passed (6)
      Tests  28 passed (28)
   Duration  5.14s
```

### Breakdown of Test Cases:
1. **`resumeParser.test.ts` (6 tests):**
   - Parses standard header, contact information, and emails.
   - Extracts categorized technical skills.
   - Parses work experience blocks, bullet points, and dates.
   - Normalizes leadership and volunteer experience.
   - Handles education entries, degrees, GPA, and graduation years.
   - Handles corrupted, empty, or whitespace-only inputs without crashes.

2. **`autosave.test.ts` (2 tests):**
   - Local storage persistence debouncing.
   - Draft version recovery on reload.

3. **`contextMenuAndLineMove.test.ts` (7 tests):**
   - Line move up (`Alt+Up`) reordering.
   - Line move down (`Alt+Down`) reordering.
   - Duplicate line creates exact clone with unique key.
   - Delete row removes targeted line.
   - Bullet toggle applies `.no-bullet` class.
   - Undo/Redo stack preservation.
   - Format copying and pasting.

4. **`exportIntegrity.test.ts` (6 tests):**
   - DOCX generation produces valid package structure.
   - TXT export preserves all sections.
   - Markdown export matches ATS plain-text parsing.
   - Single-page A4 dimension invariants.
   - Multi-page pagination bounds.
   - Custom section retention in exports.

5. **`resumeIntegrity.test.ts` (6 tests):**
   - Full roundtrip data preservation across template switching.
   - Section reordering array normalization.
   - Settings typography bounds checking.
   - Skills grouping preservation.
   - Leadership data integrity.
   - Custom sections serialization.

---

## 2. Static Typing & Production Build Verification

1. **TypeScript Type Check (`npx tsc --noEmit`):**
   - Result: `0 errors, 0 warnings`.
   - All components, edge functions, and shared libraries are strictly typed.

2. **Production Bundle Build (`npm run build`):**
   - Result: `3540 modules transformed, 42 chunks rendered`.
   - Build duration: ~53 seconds.
   - Vendor chunks cleanly separated (`vendor-react`, `vendor-supabase`, `vendor-ui`, `vendor-docx`, `vendor-pdf`, `vendor-pdfjs`).
   - Dist output ready for deployment.
