# Runtime Model Routing & Retry Compliance — P5B Final Integrity Verification

**Files Audited**:
- [modelConfig.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/ai/modelConfig.ts)
- [aiClient.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/_shared/aiClient.ts)
- [writingIntelligenceService.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/writing/writingIntelligenceService.ts)
- [company-brief/index.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/company-brief/index.ts)

## 1. Runtime Model Selection

- **Lightweight Extraction (`DEFAULT_LIGHTWEIGHT_AI_MODEL_ID`)**: `gemini-3.5-flash-lite` (fallback: `gemini-flash-lite-latest`). Verified in `p5bAiReliabilityAndStorage.test.ts` and live probe (`1524ms`, `200 OK`).
- **Complex Reasoning / Tailoring (`DEFAULT_AI_MODEL_ID`)**: `gemini-3-flash-preview` (fallback: `gemini-flash-latest`). Used by `generate-resume`, `parse-resume`, `skill-gap`, `company-brief`, and `unifiedAiService.ts`.
- **Independent Factual Verifier**: Retained deterministic claim verification in `factualVerifier.ts`, `claimClassifier.ts`, and `verifyEditedTextAgainstResume`.

## 2. Rate-Limit, Deadline & Fallback Compliance (`aiClient.ts`)

Fixed two compliance issues identified during audit:
1. **Strict Provider Retry Delay**: Removed the `15000ms` clamp in `parseRetryDelayMs` so provider `Retry-After` / `"retryDelay"` values are never shortened. If `requiredWaitMs > remainingBudget - 500`, `callAi` terminates gracefully with `AiClientError(..., "rate_limited", 429, retryAfterMs)` without retrying early.
2. **No Quota-Circumvention Fallback**: `429` rate-limit errors no longer fall back to `fallbackModels` (preventing shared-quota circumvention); fallback models are used only on `404` / `model_unavailable`.
3. **Browser Console Error Investigation**: The 2 `406 (Not Acceptable)` console errors in the prior P5B Pre-Gate run were caused by `ResumeBuilder.tsx` calling PostgREST `.single()` on `resume_drafts` when 0 rows existed (and Playwright returning `406`). Fixed `ResumeBuilder.tsx` to use `.maybeSingle()`. Final Playwright run recorded **`consoleErrorCount: 0`** and **`pageErrorCount: 0`**.

## 3. Company Intelligence Status

- Unchanged since P5B Pre-Gate: `company-brief/index.ts` passes `useSearchGrounding: !validatedUrl` and enforces strict `research_mode` (`fetched_url_grounded` | `search_grounded` | `unverified_model_knowledge`). Live `google_search` grounding remains blocked on the free-tier key (`429` quota exhaustion) and is retained as a commercial release blocker.
