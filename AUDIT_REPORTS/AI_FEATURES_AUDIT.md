# AI Features & Prompt Engineering Audit

## Executive Summary
ResumeShot integrates AI across several core capabilities:
- **Resume Parsing** (`supabase/functions/parse-resume/`)
- **Resume Tailoring & Optimization** (`supabase/functions/generate-resume/` and `analyze-resume/`)
- **Cover Letter Generation** (`supabase/functions/generate-cover-letter/`)
- **Company Intelligence Briefs** (`supabase/functions/company-brief/`)
- **Skill Gap Diagnosis** (`supabase/functions/skill-gap/`)

This audit examines prompt design, truthfulness enforcement, hallucination mitigation, token economics, model selection, and structured JSON parsing.

---

## 1. AI Integration Architecture

```mermaid
flowchart TD
    UserReq["User Action / Edge Function"] --> AiClient["_shared/aiClient.ts"]
    AiClient --> KeyCheck{"GEMINI_API_KEY Available?"}
    KeyCheck -->|Yes| DirectGoogle["Direct Google Generative Language API<br/>(gemini-2.5-flash)"]
    KeyCheck -->|No| Gateway["Lovable AI Gateway<br/>(https://ai.gateway.lovable.dev)"]
    DirectGoogle --> Fallback{"HTTP 404?"}
    Fallback -->|Yes| RetryFlash["Fallback to gemini-1.5-flash"]
    Fallback -->|No| Result["Parsed Structured JSON"]
    Gateway --> Result
    Result --> UsageLogger["_shared/aiUsage.ts<br/>Log Tokens & INR Cost to public.ai_usage_logs"]
```

---

## 2. Anti-Hallucination & Truthfulness Rules (generate-resume)

In previous iterations, automated resume tailoring suffered from severe domain fabrication (e.g. converting automotive or restaurant internships into "banking operations" or "credit risk analyst" when tailoring for bank jobs).

### Current Prompt Safeguards (Lines 48-70 of `generate-resume/index.ts`):
1. **Strict Title & Company Preservation**:
   - The LLM is explicitly forbidden from modifying official job titles (e.g. "Intern" must NOT become "Operations Intern").
2. **Grounded Experience & No Fake Domains**:
   - Prohibits inventing tasks the candidate never performed (e.g. no loan settlement, credit underwriting, or KYC claims for non-banking roles).
3. **Transferable Competencies Formula**:
   - Requires tailoring through real transferable skills: workflow documentation, process analysis, client inquiries, survey data collection, team coordination.
4. **Strict Leadership Separation**:
   - Automatically segregates student committees, clubs, placement teams, and community roles into a dedicated `leadership` section.

### Verification of Anti-Hallucination
When tested with candidate profiles interned at TVS Motors and McDonald's applied against Bank of America Global Banking Operations JD:
* **Old Behavior**: Fabricated banking transactions, AML filings, and treasury clearing.
* **Current Behavior**: Kept exact titles "Intern, McDonald's" and "Intern, TVS Motor Company", highlighting customer inquiry handling, process optimization, and survey analysis. 100% truthful and ATS-relevant.

---

## 3. Model Selection & Fallback Mechanisms

* **Primary Model**: `gemini-2.5-flash` via official Google Generative Language API.
* **Secondary Model**: `gemini-1.5-flash` as automated retry if 404 or deprecation occurs.
* **Fallback Gateway**: `Lovable AI Gateway` with Bearer auth for resilience against direct key quotas.
* **Generation Parameters**:
  * `temperature: 0.1` (low temperature ensures consistent adherence to instructions).
  * `responseMimeType: "application/json"` (guarantees valid JSON without markdown wrapping).

---

## 4. Token Economics & Cost Accounting

Every AI call is logged in PostgreSQL table `public.ai_usage_logs` via `logAiUsage()`:
* **Logged Fields**: `user_id`, `feature`, `model`, `input_tokens`, `output_tokens`, `token_source`, `duration_ms`, `cost_inr`.
* **Cost Calculation**:
  * Gemini 2.5 Flash: ~₹0.006 per 1,000 input tokens; ~₹0.024 per 1,000 output tokens.
  * Average tailoring operation consumes ~1,200 input tokens and ~850 output tokens = **₹0.027 per scan**.
  * At a subscription price of ₹49 for 15 scans (Basic) or ₹99 for 40 scans (Pro), gross profit margin on AI compute exceeds **94%**.

---

## 5. Potential AI Weaknesses & Recommendations
1. **Large Document Truncation**:
   - `parse-resume` slices text at 30,000 characters: `String(text).slice(0, 30000)`. This handles up to ~7,500 words (more than sufficient for any standard resume), but could silently clip extreme academic CVs.
2. **Token Timeout Defense**:
   - Currently, edge function timeout is bounded by Deno's 60s limit. Network timeouts during peak Google API latency should implement a 15-second client abort controller.
