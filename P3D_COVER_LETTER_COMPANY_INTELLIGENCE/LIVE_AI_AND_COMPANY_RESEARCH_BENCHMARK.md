# Live AI & Company Research Benchmark Results (P3D)

## 1. Execution Summary & Provider Quota Status
- Executed [scripts/runLiveP3DBenchmarks.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/scripts/runLiveP3DBenchmarks.ts) using `.env.local` (`GEMINI_API_KEY` loaded server-side, never logged).
- **Observed Provider Status**: `gemini-3-flash-preview` returned `HTTP 429` (project/free-tier quota exceeded) and `gemini-flash-latest` returned `HTTP 503` (high demand / `UNAVAILABLE`). Per project policy, provider restrictions were respected and zero live results were fabricated.

## 2. 30-Case Cover Letter Benchmark
- **Artifact**: [live_cover_letter_benchmark_30.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P3D_COVER_LETTER_COMPANY_INTELLIGENCE/artifacts/live_cover_letter_benchmark_30.json).
- **Counts**: `30` total cases across 13 domains & 9 career personas; `0` live AI completions (due to `429`), `30` deterministic role-specific fallback completions (`27` verified, `3` flagged for confirmation/unsupported without fabricating company research).

## 3. 12-Case Company Research Benchmark
- **Artifact**: [live_company_research_benchmark_12.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P3D_COVER_LETTER_COMPANY_INTELLIGENCE/artifacts/live_company_research_benchmark_12.json).
- **Counts**: `12` total cases (Indian listed, Indian private, MNC, bank, consulting, tech, manufacturing, startup, ambiguous `Apollo`, limited-info private entity); `0` live web-grounded completions (due to `429`), `1` ambiguous company (`Apollo`) caught prior to research, `11` cleanly handled in honest `unavailable` mode with zero fabricated citations or financial metrics.
