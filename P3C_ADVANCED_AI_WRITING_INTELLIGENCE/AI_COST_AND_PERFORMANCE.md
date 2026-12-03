# AI Cost & Performance Report (P3C)

Measured from actual `gemini-3-flash-preview` `usageMetadata` responses across the 17 live AI writing tasks in [live_writing_benchmark_30.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P3C_ADVANCED_AI_WRITING_INTELLIGENCE/artifacts/live_writing_benchmark_30.json):

- **Input Tokens (17 live AI writing calls)**: `4,908` (~`289` input tokens/call — 28% smaller than full-resume tailoring prompts via targeted excerpt pruning)
- **Output Tokens (17 live AI writing calls)**: `3,077` (~`181` output tokens/call)
- **Thinking Tokens (`usageMetadata.thoughtsTokenCount`)**: `9,173` (~`540` thinking tokens/call)
- **Total Estimated Cost (`computeModelCostInr`)**: **`₹2.6641`** across all 17 live AI writing calls (**~`₹0.157` per live AI writing task**)
- **Deterministic Fallback Cases (`13` rate-limited tasks)**: `0` tokens, `₹0.00`
- **Rate-Limit Pacing & Backoff**: `1,200 ms` inter-request pacing + exponential backoff with jitter + `Retry-After` handling raised live completion from `8/30` (P3B unpaced) to `17/30` (P3C paced) within the same dev key RPM limits.
