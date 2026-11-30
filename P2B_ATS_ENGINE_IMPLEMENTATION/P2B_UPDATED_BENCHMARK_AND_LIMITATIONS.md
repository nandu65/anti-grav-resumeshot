# P2B.1 Updated Benchmark & Remaining Limitations

## 1. 100-Pair Benchmark + Held-Out Hardening Validation
- **Existing 100-Pair Benchmark (`BENCHMARK_DATASET`)**:
  - Engine 2.0: **90/100 (90.0%)** in-band (Dev: 63/70, Eval: 27/30) vs Engine 1.0: **70/100 (70.0%)**.
  - **Investigation of `missing_mandatory` (10/10 scored `0` vs expected `10–55`)**: In that synthetic scenario, the candidate (`Clinic Coordinator`) lacked both mandatory healthcare credentials (`RN license`, `HIPAA cert`) and had no direct title/skill overlap with `Healthcare Compliance Officer`. Scoring `0` for qualification compatibility when 0% of mandatory requirements are met is defensible; we did NOT tune scoring weights on the benchmark.
- **New Held-Out Hardening Cases (`src/test/atsEngineV2Hardening.test.ts`)**:
  - `ho_01` (Unseen skills `FastAPI`, `LangGraph`): extracted both unseen skills (`dynamic_jd:fastapi`, `dynamic_jd:langgraph`), `mandatoryEligibilityStatus: "eligible"`, score in `70–100`.
  - `ho_02` (Unseen standards `ISO 27001`, `SOX 404`): extracted both standards, `eligible`, score in `70–100`.
  - `ho_03` (Incomplete year-only dates + non-technical Legal `LL.B.`): `eligible`, score in `70–100`.
  - `ho_04` (Explicit `US work authorization` unconfirmed): `mandatoryEligibilityStatus: "unconfirmed"`, score in `45–95`.
  - Verified deterministic consistency (identical scores across repeated runs) and exact score reconciliation (`Math.round(sum(subcomponents.earned)) === score`).

## 2. Remaining Limitations
1. **PDF/DOCX Binary Parsing in Edge Function**: `ats-score-v2` accepts parsed `resume` text or `builderData` JSON; binary PDF/DOCX extraction runs client-side via `pdfjs-dist`/`mammoth` (`documentParser.ts`).
2. **Live Supabase Staging/Remote Call**: Local `supabase` CLI is not installed on this workstation, so `ats-score-v2` was verified via real Deno `Request`/`Response` HTTP handler tests (`deno test`) and `deno check` rather than a live remote Supabase deployment.
3. **OCR for Scanned PDFs**: Image-only PDFs are reliably flagged (`IMAGE_ONLY_PDF`) and `jobCompatibility` is returned as `null`; OCR remains out of scope.
