# Backend & Edge Function Validation — P5B Pre-Gate

## 1. Edge Functions Updated

- [supabase/functions/_shared/aiClient.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/_shared/aiClient.ts): Hardened timeout, retry, `Retry-After`/`retryDelay` parsing, fallback chain, JSON validation, and optional `google_search` grounding.
- [supabase/functions/generate-resume/index.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/generate-resume/index.ts): Migrated model default to `"gemini-3-flash-preview"`.
- [supabase/functions/parse-resume/index.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/parse-resume/index.ts): Migrated model default to `"gemini-3-flash-preview"`.
- [supabase/functions/skill-gap/index.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/skill-gap/index.ts): Migrated model default to `"gemini-3-flash-preview"`.
- [supabase/functions/company-brief/index.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/supabase/functions/company-brief/index.ts): Added `useSearchGrounding: !validatedUrl` and strict `research_mode` / `grounding_sources` output attribution.

## 2. Deno Test Verification

Ran `deno test --config supabase/functions/deno.json --allow-env --allow-net supabase/functions/ats-score-v2/index.test.ts supabase/functions/_shared/aiClient.test.ts`:
- `ats-score-v2/index.test.ts`: **6 passed, 0 failed**.
- `_shared/aiClient.test.ts`: **4 passed, 0 failed**.
- Total Deno tests: **10 passed, 0 failed**.
