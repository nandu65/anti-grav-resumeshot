# P4D.2 — Field-Level Round-Trip Results

All field-level assertions are recorded in:
- `P4D2_FINAL_ROUNDTRIP_CORRECTIONS/artifacts/field_level_comparison.json`
- `P4D2_FINAL_ROUNDTRIP_CORRECTIONS/artifacts/generalization_12_fixtures.json`
- `P4D2_FINAL_ROUNDTRIP_CORRECTIONS/artifacts/template_35_field_extraction.json`
- Reimported canonical samples: `P4D2_FINAL_ROUNDTRIP_CORRECTIONS/samples/reimport_pdf_canonical.json` and `reimport_docx_canonical.json`

## 1. Indian MBA Placement Field-Level Matrix (PDF & DOCX)

| Field | Expected | PDF Reimport | DOCX Reimport | Match |
| :--- | :--- | :--- | :--- | :--- |
| `personal.name` | `Aarav Mehta` | `Aarav Mehta` | `Aarav Mehta` | Pass |
| `personal.email` | `aarav.synth@example.com` | `aarav.synth@example.com` | `aarav.synth@example.com` | Pass |
| `education[0]` | `MBA (Finance)` \| `IIM Example` \| `2024`–`2026` \| `8.9 CGPA` \| `pursuing` | Exact match | Exact match | Pass |
| `education[1]` | `B.Com (Hons)` \| `St. Xavier's College` \| `2020`–`2023` \| `8.7 CGPA` \| `completed` | Exact match | Exact match | Pass |
| `education[2]` | `Class XII (CBSE)` \| `Delhi Public School` \| `2019`–`2020` \| `95.2%` \| `completed` | Exact match | Exact match | Pass |
| `education[3]` | `Class X (CBSE)` \| `Delhi Public School` \| `2017`–`2018` \| `94.6%` \| `completed` | Exact match | Exact match | Pass |
| `internships[0]` | `Summer Finance Intern`, `Acme Capital Advisors`, `Mumbai`, `Apr 2025`–`Jun 2025` | Exact match | Exact match | Pass |
| `projects[0]` | `M&A Valuation Capstone`, `1` bullet | Exact match | Exact match | Pass |

## 2. Generalization & 35-Template Coverage

- **12 Fictional Generalization Fixtures:** Passed across PDF and DOCX round-trips (`atsEngineV4P4D2.test.ts` test 2).
- **35 Templates Targeted Extraction & Geometry Check:** Passed across all 35 templates (`atsEngineV4P4D2.test.ts` test 3).
