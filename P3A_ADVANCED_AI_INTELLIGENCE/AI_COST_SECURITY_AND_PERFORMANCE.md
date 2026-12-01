# AI Cost, Security & Performance (P3A)

## 1. Cost Optimization Controls
- **Deterministic-First Routing**: Unambiguous profiles bypass LLM calls completely (`0` tokens, `$0.00` / `₹0.00`).
- **Model Tiering**: Lightweight extraction/normalization tasks target `gemini-2.5-flash-lite` (`$0.10 / $0.40` per 1M tokens), reserving `gemini-2.5-flash` (`$0.30 / $2.50` per 1M tokens) for contextual reasoning.
- **Context Pruning & Caching**: Inputs are bounded (`maxInputChars`), tenant-isolated via `UserIsolatedAnalysisCache` + `aiConfigVersion` cache keys, and backed by atomic DB reservation (`reserve_ats_idempotency`) so retries/failures never burn extra scan credits.

## 2. AI Security & Privacy Hardening
- **Expanded PII Redaction ([inputSanitizer.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/security/inputSanitizer.ts))**: Redacts email addresses, phone numbers, LinkedIn/GitHub/GitLab URLs, PAN/government ID patterns, and candidate names prior to AI provider calls.
- **Untrusted Data Isolation**: Prompts wrap resume and JD excerpts in `<UNTRUSTED_RESUME_DATA>` and `<UNTRUSTED_JD_DATA>` delimiters; pattern-based sanitization is explicitly documented as defense-in-depth only.
- **Zero Tool Execution & Zero AI Numeric Scoring**: Document content cannot invoke tools or external URLs, and all numeric scores remain 100% deterministic.
