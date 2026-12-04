# P4D.3 — Browser Download Field-Level Comparison

Verified via Playwright (`verify_p4d3_fidelity.mjs`) against the production `vite preview` server (`http://localhost:4173/builder`). Every PDF (`downloads/p4d3_*.pdf`) and DOCX (`downloads/p4d3_*.docx`) was downloaded through the Builder UI Export menu and independently parsed with `pdfjs-dist` and `mammoth`/`jszip`.

Artifact: `P4D3_BUILDER_EXPORT_INTEGRITY/artifacts/browser_export_fidelity_p4d3.json`

## 1. Per-Template Browser E2E Results (29 Required Field Checks Each)

| Template ID | Snapshot `contentHashMatched` | Preview Badge | Preview Missing | PDF Pages / Size | PDF Missing | DOCX Size / XML | DOCX Missing |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `modern` | `true` | `1 Page Layout` | `[]` (0/29) | 1p / 80,416 B | `[]` (0/29) | 9,988 B / `word/document.xml` | `[]` (0/29) |
| `indian-mba-placement` | `true` | `1 Page Layout` | `[]` (0/29) | 1p / 81,089 B | `[]` (0/29) | 10,114 B / `word/document.xml` | `[]` (0/29) |
| `sidebar-dark` | `true` | `1 Page Layout` | `[]` (0/29) | 1p / 80,291 B | `[]` (0/29) | 9,961 B / `word/document.xml` | `[]` (0/29) |
| `harvard-classic` | `true` | `1 Page Layout` | `[]` (0/29) | 1p / 80,325 B | `[]` (0/29) | 9,718 B / `word/document.xml` | `[]` (0/29) |
| `academic-cv` | `true` | `1 Page Layout` | `[]` (0/29) | 1p / 80,756 B | `[]` (0/29) | 9,788 B / `word/document.xml` | `[]` (0/29) |

- **Content Hash (`SHA-256` of normalized `doc.content` projection):** `c222f3be3e32cd6cb4455b8435ac9bb4737387bc980f18c18431dbcc3fdee4f6` (matched across source and normalized builder snapshot).
- **Verified Fields (all 29):** `Aarav Mehta`, `MBA Candidate — Finance & Strategy`, `aarav.synth@example.com`, `+91 98765 43210`, `Mumbai, India`, `linkedin.com/in/aarav-synth`, summary, 4 education rows (`MBA (Finance)` / `IIM Example` / `8.9 CGPA` / `Pursuing`, `B.Com (Hons)` / `St. Xavier's College` / `8.7 CGPA`, `Class XII (CBSE)` / `95.2%`, `Class X (CBSE)` / `94.6%`), `Summer Finance Intern` / `Acme Capital Advisors` / `Apr 2025`, `M&A Valuation Capstone`, `Financial Modeling`, `CFA Level I Cleared`, `Secretary, Finance Club` / `180+ teams`, and `Placement Coordinator`.

## 2. Generalization 12-Fixture Field-Level Verification

Artifact: `P4D3_BUILDER_EXPORT_INTEGRITY/artifacts/generalization_12_field_results.json`
All 12 purpose-specific fixtures passed (`atsEngineV4P4D3.test.ts` test 3), verifying multi-internship separation, multi-job grouping, multi-project bullet association, pursuing status, leadership preservation, custom sections, categorized skills, certifications, Unicode (`₹45 Cr`, `€1.2M`), LinkedIn/GitHub URLs, 4-row academic table header exclusion, and corporate suffix location splitting.
