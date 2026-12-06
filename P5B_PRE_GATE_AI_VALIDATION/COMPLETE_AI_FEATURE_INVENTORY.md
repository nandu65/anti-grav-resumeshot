# Complete AI Feature Inventory

## Server-Side Supabase Edge Functions (`supabase/functions/`)
Shared client: `supabase/functions/_shared/aiClient.ts` (`GEMINI_API_KEY` -> `generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview`, fallback `gemini-flash-latest` on 404, or `LOVABLE_API_KEY` -> `ai.gateway.lovable.dev`).
- `ats-score-v2`, `ats-score`, `analyze-resume`, `skill-gap`, `generate-cover-letter`, `company-brief`, `generate-resume`, `parse-resume`, `jd-from-url`.

## Frontend AI & Deterministic Fallback Services (`src/lib/ats-engine-v2/`)
- `ai/geminiEnrichment.ts` & `ai/unifiedAiService.ts`: ATS enrichment, contextual matching.
- `tailoring/tailoringEngine.ts` & `tailoring/factualVerifier.ts`: Resume tailoring & claim verification (`verifyTailoringSuggestion`).
- `writing/writingIntelligenceService.ts`: `runUnifiedWritingAssistant` (bullet improvement, summary, grammar, achievement discovery).
- `coverLetter/coverLetterEngine.ts`: Evidence-first cover letter generation.
- `company/companyResearchService.ts`: Company brief (pure LLM text unless an SSRF-validated URL is provided; no independent web search engine).
- `career/careerIntelligenceService.ts`: Career recommendations & adjacent roles.
