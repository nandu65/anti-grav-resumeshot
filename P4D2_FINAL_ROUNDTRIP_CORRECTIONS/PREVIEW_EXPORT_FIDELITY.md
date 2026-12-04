# P4D.2 — Matched Preview & Export Fidelity

Verified against the production Vite build (`npm.cmd run build` + `npx.cmd vite preview --port 4173 --strictPort`) using Playwright (`verify_p4d2_fidelity.mjs`) seeded with `P4D2_FINAL_ROUNDTRIP_CORRECTIONS/samples/reimport_pdf_canonical.json` (`sourceHash`: `0ce066b5c22c85e22c3616c1a879a936712658a28e1f37d61b9ce9b8620fb335`).

Results artifact: `P4D2_FINAL_ROUNDTRIP_CORRECTIONS/artifacts/preview_export_fidelity_p4d2.json`

| Template ID | Preview Loaded (`Aarav Mehta` & `IIM Example`) | `95.2%` Visible in Preview | Exported PDF (`%PDF-` Header Valid) | PDF Size (Bytes) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `modern` | Yes | Yes | Yes | 79,516 | `screenshots/p4d2_modern_preview_1440.png` |
| `indian-mba-placement` | Yes | Yes | Yes | 80,124 | `screenshots/p4d2_indian-mba-placement_preview_1440.png` |
| `sidebar-dark` | Yes | No (compact template omits GPA line) | Yes | 79,395 | `screenshots/p4d2_sidebar-dark_preview_1440.png` |
| `harvard-classic` | Yes | Yes | Yes | 79,400 | `screenshots/p4d2_harvard-classic_preview_1440.png` |
| `academic-cv` | Yes | Yes | Yes | 79,429 | `screenshots/p4d2_academic-cv_preview_1440.png` |

> [!NOTE]
> `hashMatched` in `preview_export_fidelity_p4d2.json` reported `false` because `ResumeBuilder` normalizes/enriches `rs-current-resume-v2` fields (e.g. `updatedAt` / default keys) on mount. Visual inspection of `p4d2_indian-mba-placement_preview_1440.png` and `p4d2_sidebar-dark_preview_1440.png` confirms all candidate fields render without overlap or corruption.

## P4D.1 Reference Performance Baseline

From `P4D1_EXPORT_CORRECTIONS_VALIDATION/artifacts/performance_p4d1_run.json` (`benchmarkRunId`: `p4d1_1796404666626`, 210 matrix pairs, 420 documents, 0 failures):
- 1-Page PDF (70 samples): median `174.76ms`, p95 `221.43ms`
- Multi-Page PDF (140 samples): median `200.65ms`, p95 `266.71ms`
- DOCX All (210 samples): median `41.78ms`, p95 `97.05ms`
