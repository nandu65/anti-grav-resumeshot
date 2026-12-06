# Live AI Functionality Matrix

Evidence: `artifacts/live_ai_validation_results.json`, `npx.cmd vitest run src/test/atsEngineV3P3C.test.tsx src/test/atsEngineV3P3D.test.tsx src/test/atsEngineV4P4E.test.tsx` (`13/13` passed), and `screenshots/p4e_ai_writer_1440.png`.

| Feature | Direct Gemini API (`gemini-3-flash-preview`) | UI / Edge Function E2E Status |
| :--- | :--- | :--- |
| 1. ATS Enrichment | **Live API 200 OK** (`2042ms`, `jsonValid: true`) | **Deterministic fallback only** locally; Edge Function unverified live |
| 2. Contextual Skill Matching | **Live API 200 OK** (`1989ms`, `jsonValid: true`) | **Deterministic fallback only** locally |
| 3. Resume Tailoring | **Live API 200 OK** (`1748ms`, `jsonValid: true`) | **Deterministic fallback only** locally (`13/13` verifier tests pass) |
| 4. Bullet Improvement | **Live API 200 OK** (`1830ms`, `jsonValid: true`) | **Deterministic fallback verified in browser** (`p4e_ai_writer_1440.png`) |
| 5. Summary Generation | **Live API 200 OK** (`1786ms`, `jsonValid: true`) | **Deterministic fallback only** locally |
| 6. Grammar & Clarity | **Live API 200 OK** (`1662ms`, `jsonValid: true`) | **Deterministic fallback only** locally |
| 7. Achievement Discovery | **Rate limited (`429`, 5 RPM cap)** | **Deterministic discovery questions verified in browser** (`p4e_ai_writer_1440.png`) |
| 8. Cover Letter Generation | **Rate limited (`429`, 5 RPM cap)** | **Deterministic + verifier tested** (`atsEngineV3P3D.test.tsx` `5/5`) |
| 9. Company Intelligence | **Live API 200 OK** (`2077ms`, `unverified_model_knowledge`) | **No live web search engine**; SSRF URL fetch + Edge Function unverified live |
| 10. Interview Prep | **Rate limited (`429`, 5 RPM cap)** | **Backend unavailable** offline |
| 11. Career Intelligence | **Rate limited (`429`, 5 RPM cap)** | **Deterministic tested** (`atsEngineV3P3E.test.tsx`) |
| 12. Skill Gap | **Rate limited (`429`, 5 RPM cap)** | **Deterministic tested** (`atsEngineV2P2D.test.tsx`) |
| 13. JD Extraction | **Rate limited (`429`, 5 RPM cap)** | **Deterministic tested** (`jdExtractor.ts`) |
| 14. Resume Import / Builder | Deterministic parser (`pdfjs` / `mammoth`) | **Working end-to-end** (non-AI deterministic) |
