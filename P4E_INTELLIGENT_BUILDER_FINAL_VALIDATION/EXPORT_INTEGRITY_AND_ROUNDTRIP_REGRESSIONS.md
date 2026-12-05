# P4E — Export Integrity & Round-Trip Regressions

- **Indian MBA Placement Browser Downloads (`downloads/p4e_indian-mba-placement.pdf` & `.docx`):** `porHeadingCountPdf: 1`, `porHeadingCountDocx: 1`, `mbaPdfPages: 1`, `mbaPdfHasLinkedIn: true`, `mbaPdfHasPursuing: true`, `mbaDocxHasSecretary: true`, `mbaDocxHasPlacement: true`.
- **Modern PDF Logical Reading Order (`samples/modern_reading_order_fixed.pdf`):** Candidate name & email extract before `EXPERIENCE` and `EDUCATION`.
- **Multi-Page & Unicode (`artifacts/multipage_regression_p4e.json`):** `sidebar-dark` (`A4`), `academic-cv` (`A4`), `modern` (`LETTER`), and `tech-specialist` (`A4`) all produced `>= 2` pages with `₹45 Cr` and `€1.2M` preserved.
- **Prior Round-Trip Suites:** `atsEngineV4P4D.test.ts` (`4/4`), `atsEngineV4P4D1.test.ts` (`4/4`), `atsEngineV4P4D2.test.ts` (`3/3`), `atsEngineV4P4D3.test.ts` (`3/3`), and `atsEngineV4P4E.test.tsx` (`4/4`) all passed in the final full suite.
