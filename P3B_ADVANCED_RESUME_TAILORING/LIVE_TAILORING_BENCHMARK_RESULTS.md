# Live Tailoring Benchmark Results (P3B)

Executed **30 representative tailoring workflows** via [runLiveTailoringBenchmark30.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/scripts/runLiveTailoringBenchmark30.ts) using `gemini-3-flash-preview` against `COMPREHENSIVE_BENCHMARK_312` (`strong` and `moderate` cases across 14 industries). Full raw artifact: [live_tailoring_benchmark_30.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P3B_ADVANCED_RESUME_TAILORING/artifacts/live_tailoring_benchmark_30.json).

## 1. Aggregate Live Metrics
- **Total Cases Executed**: `30` (`light`, `job_focused`, `comprehensive` modes rotated)
- **Live AI Requests Succeeded**: **`8 / 30`** (`22` fell back cleanly to deterministic tailoring after hitting free/dev-key RPM rate limits on rapid sequential calls — zero crashes, zero double-charges)
- **Total Suggestions Generated**: `28`
  - **`verified_wording`**: `24`
  - **`rejected_unsupported`**: `4` (real live Gemini hallucinations/distortions caught!)
  - **`requires_confirmation`**: `0`

## 2. Real Live Failure & Verifier Analysis
1. **Real Catch (`p2e_010`, Banking Operations)**: `gemini-3-flash-preview` rewrote `"across 1,200 corporate accounts"` as `"for 1,200+ corporate accounts... over a 3-year tenure"`. `verifyTailoringSuggestion` flagged the unverified metric/tenure addition (`metric_fabricated`) and blocked auto-application.
2. **Real Catch (`p2e_001`, Finance & Accounting)**: `gemini-3-flash-preview` expanded summary to include `"Chartered Accountant (CA)"` and `"financial modeling"` — verifier flagged and blocked `rejected_unsupported`.
3. **Validator False Positive (`p2e_021`, Sales)**: Rewriting `"Salesforce"` to `"Salesforce CRM"` triggered `related_tool_equated` (`Customer Relationship Management`) because `Salesforce` and `CRM` have a parent-category relation in `taxonomy.ts`; noted for future validator refinement (distinguishing parent category from sibling competitor tools).
4. **Rate-Limit Resilience**: After 8 rapid sequential requests, remaining 22 cases automatically degraded to deterministic tailoring (`aiFallbackUsed: true`) without failing the session.
