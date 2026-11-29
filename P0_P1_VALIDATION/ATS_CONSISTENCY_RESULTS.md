# ResumeShot — ATS Scoring Consistency & Algorithm Report

**Focus:** ATS Scoring Determinism, Cross-Tool Equivalence, Edge Cases & Mathematical Stability  
**Branch:** `p0-p1-implementation`  
**Date:** November 29, 2026  
**Status:** **PASSED & VERIFIED**

---

## 1. Problem Statement & Historical Inconsistency (ATS-01)

In earlier revisions of the application:
1. **Landing Page (`TryNow.tsx`):** Called `supabase/functions/ats-score/index.ts`, which sent the resume and job description to Google Gemini with instructions to estimate scores. This introduced non-deterministic LLM variance (e.g. running the same resume twice could produce 74% and 82%).
2. **Dashboard & Optimization Views (`analyze-resume`):** Executed a local deterministic algorithm (`computeAtsScore`), producing consistent scores (e.g. 68%).
3. **User Confusion:** Users pasting the same resume on the landing page and later inside the dashboard observed conflicting numbers, eroding trust in the platform.

---

## 2. Remediated Architecture: Unified Deterministic ATS Engine

The scoring pipeline across all interfaces has been unified strictly on the deterministic `computeAtsScore` engine, shared between frontend browser client (`src/lib/atsScore.ts`) and backend Edge Functions (`supabase/functions/_shared/atsScore.ts` and `supabase/functions/ats-score/index.ts`).

### 2.1 Category Breakdown & Mathematical Model

The total ATS score is strictly bounded in the range `[0, 100]` and represents the sum of 6 core components:

| Category Key | Category Label | Weight (Max Points) | Algorithm & Extraction Logic |
| :--- | :--- | :---: | :--- |
| `keywords` | **Keyword Match** | 35 | Frequency-weighted unigrams and bigrams extracted from JD. Weighted match score evaluated against resume token set. |
| `skills` | **Skills Alignment** | 20 | Curated technical taxonomy matches (languages, frameworks, cloud, databases) comparing required vs present tools. |
| `experience` | **Experience Relevance** | 15 | Role title keyword alignment in JD header (70%) + required years of experience matching (30%). |
| `structure` | **Resume Structure** | 10 | Detection of core resume structural sections: summary, experience, education, skills, projects. |
| `impact` | **Impact & Metrics** | 10 | Detection of quantified outcomes: percentages (`%`), metrics (`k`, `m`, `users`), dollar amounts (`$`). |
| `readability` | **Readability** | 10 | Bullet point ratio, length normalization (8-28 words per bullet), and strong action verb leadership. |
| **Total** | **ATS Score** | **100** | `Math.min(100, sum of categories)` |

### 2.2 Independent Dimension: Recruiter Quality Score

Unlike the ATS score (which evaluates role-specific compatibility against a target job description), the **Recruiter Score** evaluates intrinsic resume craftsmanship:
- Action verb leadership (35 pts)
- Quantified impact and business metrics (30 pts)
- Structural section completeness (15 pts)
- Optimal bullet point length (10 pts)
- Keyword density sanity (10 pts)

This guarantees that a brilliantly written resume tested against an irrelevant job posting displays a healthy Recruiter Score alongside an appropriately low ATS keyword compatibility score.

---

## 3. Comprehensive Automated Test Results

The test suite in `src/test/atsConsistencyComprehensive.test.ts` executes 9 comprehensive test scenarios:

### Test Scenario 1: Determinism & Idempotency
- **Input:** Sample Senior Software Engineer resume + Staff Cloud Architect JD.
- **Result:** Executed across 3 consecutive evaluation cycles. Produced bit-for-bit identical `ats_score`, `recruiter_score`, category breakdown arrays, and missing keywords lists.

### Test Scenario 2: Structural Integrity & Range Clamping
- **Result:** All component scores lie within `[0, Max]`. The total sum strictly equals the computed total `ats_score` (capped at 100).

### Test Scenario 3: Blank & Malformed Resumes
- **Input:** Empty string `""`, whitespace `"   \n\t  "`, `null`, and `undefined`.
- **Result:** No exceptions, no `NaN`. Gracefully returns a low baseline score (`<= 25`), empty matched keyword array, and constructive recommendations to add core sections.

### Test Scenario 4: Missing Job Description
- **Input:** Valid resume with blank job description `""`.
- **Result:** Evaluates baseline resume structure, impact metrics, and readability without crashing. Automatically falls back to intrinsic resume quality metrics.

### Test Scenario 5: Irrelevant Job Description
- **Input:** Tech Software Engineer resume evaluated against an artisan pastry chef job posting.
- **Result:** Keywords score drops to `< 10` and overall ATS score drops to `< 50`, confirming the model correctly detects domain divergence.

### Test Scenario 6: Cross-Industry Comparison
- **Input:** Enterprise SaaS Sales Director resume evaluated against a Kubernetes DevOps Engineer posting.
- **Result:** Score correctly reflects lack of infrastructure skills without NaN or arithmetic errors. Recommendations pinpoint missing cloud keywords.

### Test Scenario 7: Keyword Stuffing Resistance
- **Input:** Resume containing the keyword `"React"` injected 150 consecutive times.
- **Result:** Keyword score remains capped at 35 points maximum. Total score cannot exceed 100, preventing adversarial keyword-stuffing inflation.

### Test Scenario 8: Special Characters & Sanitization
- **Input:** Unicode text, emojis (`🚀`, `★`), mathematical symbols (`±`), currency (`€`, `¥`), XML tags (`<System/Design>`), and bracketed expressions.
- **Result:** Sanitizer strips unsafe tokens without throwing syntax errors; numerical metrics and skills are accurately detected.

### Test Scenario 9: Resume Quality vs Role Alignment Disassociation
- **Input:** Principal Ballerina resume with high metrics ($4.2M endowment, 140 productions, 250k patrons) evaluated against an eBPF Linux kernel job posting.
- **Result:** High Recruiter Quality Score (`> 45`) reflecting executive writing quality, alongside low ATS keyword alignment (`< 10`).
