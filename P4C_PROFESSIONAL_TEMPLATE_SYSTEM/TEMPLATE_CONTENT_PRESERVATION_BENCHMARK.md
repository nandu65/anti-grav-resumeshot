# Template Content Preservation Benchmark

- **Artifacts:** `artifacts/template_content_preservation_35.json`, `artifacts/template_verification_matrix_35.json`, `artifacts/synthetic_profiles_8.json`
- **Profiles Tested:** 8 synthetic profiles (`indian_mba_intern`, `undergrad_fresher`, `finance_accounting`, `banking_investment`, `software_engineer`, `marketing_pro`, `experienced_exec`, `academic_researcher`).
- **Canonical Preservation:** Switching sequentially across all `35` templates preserved candidate name, 4 education entries, custom sections, and all stable IDs (`allIdsIntact: true`).
- **Rendered Coverage:** `35/35` templates rendered all expected fields with zero invalid literals.
