# AI Cost & Performance (P3D)

## 1. Token & Cost Instrumentation
- Both [companyResearchService.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/company/companyResearchService.ts) and [coverLetterEngine.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/coverLetter/coverLetterEngine.ts) record `inputTokens`, `outputTokens`, `thinkingTokens`, `groundingQueries`, `estimatedCostInr` (via `computeModelCostInr`), and `latencyMs`.
- **Token Optimization**:
  - `JobApplicationContext` extracts candidate facts once per resume/JD pair.
  - `CoverLetterPlan` passes only top-3 relevant company facts instead of the full company report.
  - `regenerateCoverLetterParagraph` regenerates individual paragraphs rather than the entire letter.
  - `CompanyResearchCache` deduplicates concurrent requests and caches public company research for 24h.

## 2. Observed Benchmark Cost
- During `runLiveP3DBenchmarks.ts`, upstream Gemini quota (`HTTP 429`) prevented live completions, so observed AI token spend was `0` (`₹0.000000`) and all 42 requests fell back cleanly to deterministic execution.
