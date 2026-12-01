# AI Cost & Performance Report (P3B)

## 1. Live 30-Case Tailoring Token & Cost Measurements
Measured from actual `gemini-3-flash-preview` `usageMetadata` responses in [live_tailoring_benchmark_30.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P3B_ADVANCED_RESUME_TAILORING/artifacts/live_tailoring_benchmark_30.json):

- **Input Tokens (8 live AI calls)**: `3,223` (~`403` input tokens/call)
- **Output Tokens (8 live AI calls)**: `1,841` (~`230` output tokens/call)
- **Thinking Tokens (`usageMetadata.thoughtsTokenCount`)**: `5,173` (~`647` thinking tokens/call)
- **Total Estimated Cost (`computeModelCostInr`)**: **`₹1.5357`** across all 8 live AI sessions (~**`₹0.192` per live AI tailoring session** including thinking tokens)
- **Deterministic Fallback Sessions (`22` rate-limited cases)**: `0` tokens, `₹0.00`

## 2. Cost Optimization Controls Implemented
- **Single Batched Tailoring Call per Session**: Summary + bullet rewrites are generated in one structured JSON request per tailoring session rather than N per-bullet calls.
- **PII Redaction & Context Pruning**: `redactPiiForAi` strips email, phone, LinkedIn/GitHub URLs, PAN/Gov IDs, and candidate name; resume/JD inputs are bounded (`10,000` / `6,000` chars).
- **Deterministic Baseline & Reanalysis**: Scoring (`Job Compatibility`, `ATS Readiness`, `Recruiter Quality`) and factual verification run locally in TypeScript (`0` LLM cost).
- **Quotas & Pricing Preserved**: Existing plans, scan quotas, and Razorpay pricing remain unchanged.
