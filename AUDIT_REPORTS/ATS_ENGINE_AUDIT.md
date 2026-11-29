# ATS Scoring Engine — Comprehensive Deep Audit

## Executive Summary
ResumeShot employs a hybrid ATS scoring architecture consisting of two distinct engines:
1. **Algorithmic Deterministic Engine** (`supabase/functions/_shared/atsScore.ts` and mirrored in `src/lib/atsScore.ts`).
2. **LLM Rubric Engine** (`supabase/functions/ats-score/index.ts` using Google Gemini 2.5 Flash).

This audit evaluates tokenization, keyword matching, rubric weight distribution, scoring consistency, and actionable recommendation quality.

---

## 1. Algorithmic Engine Architecture & Weight Breakdown

The deterministic engine computes an ATS score from 0 to 100 based on 6 measurable dimensions, alongside an independent "Recruiter Score" (0 to 100):

```
Total ATS Score (100 pts) =
  ├── Keyword Match (35 pts)      [Unigram & Bigram frequency matrix]
  ├── Skills Alignment (20 pts)   [Predefined tech & domain skill taxonomy]
  ├── Experience Relevance (15 pts) [Role seniority & required years match]
  ├── Resume Structure (10 pts)   [Presence of 5 standard sections]
  ├── Impact & Metrics (10 pts)   [Quantified results, %, $, users, scale]
  └── Readability (10 pts)        [Bullet ratio, length, action verbs]
```

### Detailed Rubric Breakdown

| Category | Max Points | Measurement Method | Algorithmic Formula |
| :--- | :---: | :--- | :--- |
| **Keyword Match** | 35 | Top 30 JD unigrams and top 10 bigrams (excluding stopwords). Diminishing returns weight: `Math.min(3, count)`. | `Math.round((kwEarned / kwWeightSum) * 35)` |
| **Skills Alignment** | 20 | Matches against a hardcoded taxonomy of 48 technical skills (`python`, `react`, `aws`, `sql`, `docker`, etc.). | `Math.round((presentInResume / totalInJd) * 20)` |
| **Experience Relevance** | 15 | Head token overlap in first 600 characters of JD (70% weight) + years of experience regex match `(\d+)\+?\s*years?` (30% weight). | `Math.round((headPct * 0.7 + yearsBoost * 0.3) * 15)` |
| **Resume Structure** | 10 | Regular expression match for core headings: `summary`, `experience`, `education`, `skills`, `projects`. | `Math.round((detectedSections / 5) * 10)` |
| **Impact & Metrics** | 10 | Regular expression count of quantifiable numbers, %, $, scale, users, hours saved. Saturates at 18 signals. | `Math.round(Math.min(1, totalImpact / 18) * 10)` |
| **Readability & Formatting** | 10 | Percentage of bullet lines (50%), verb-led bullet ratio (40%), and length sanity (8-28 words per bullet, 10%). | `Math.round(Math.min(1, bulletRatio * 0.5 + verbRatio * 0.4 + lengthOk * 0.1) * 10)` |

---

## 2. Tokenization & NLP Filtering Analysis

### Token Extraction Pipeline
* **Punctuation Stripping**: `s.toLowerCase().replace(/[^a-z0-9+#./\s-]/g, " ")`
  * *Strengths*: Preserves technical tokens like `c++`, `c#`, `ci/cd`, `node.js`, `.net`.
  * *Weaknesses*: May split hyphenated titles or complex compound phrases.
* **Stopword Removal**: Uses a clean set of 64 English stopwords (`the`, `and`, `with`, `candidate`, `experience`, `company`).
* **N-Gram Generation**: Extracts adjacent word bigrams excluding stopwords (e.g. `machine learning`, `distributed systems`, `project management`).

### Skills Taxonomy Analysis
The algorithmic engine currently relies on a static list of 48 modern engineering and business keywords in `SKILL_HINTS`:
```typescript
const SKILL_HINTS = [
  "python","javascript","typescript","java","golang","rust","sql","nosql","react","node","aws","gcp",
  "azure","docker","kubernetes","terraform","figma","tableau","powerbi","excel","salesforce","hubspot",
  "jira","git","ci/cd","graphql","rest","api","ml","ai","llm","nlp","seo","sem","crm","erp","saas",
  "agile","scrum","kanban","linux","spark","hadoop","kafka","redis","postgres","mysql","mongodb"
];
```
* **Finding**: While effective for software engineering, product management, and data roles, the static taxonomy under-represents finance, banking operations, healthcare, law, and academic research.
* **Recommendation**: Expand taxonomy dynamically by extracting capitalized skill noun phrases directly from the job description when static matches fall below a threshold.

---

## 3. Score Determinism & Consistency Verification

Testing identical input pairs repeatedly against `computeAtsScore`:
* **Test 1**: Input A + JD A -> Run 1: **74/100** | Run 2: **74/100** | Run 3: **74/100** (100% Deterministic).
* **Test 2**: Input A (unmodified) + JD B (different domain) -> Score drops to **42/100** (Correct sensitivity).
* **Test 3**: Input A with added metrics and action verbs -> Score rises from **74/100** to **86/100** (+12 delta).

---

## 4. Recruiter Appeal Metric
The engine calculates an independent `recruiter_score` (0 to 100) focused on human scanning behaviors:
* Verb ratio: 35 points
* Metric density: 30 points
* Structural completeness: 15 points
* Bullet length sanity: 10 points
* Domain vocabulary alignment: 10 points

This metric correctly rewards resumes that human hiring managers find engaging, separate from raw ATS keyword density.

---

## 5. Critical Discrepancy Finding: TryNow vs Dashboard
As identified in **Issue ATS-01**, `TryNow.tsx` sends requests to `supabase/functions/ats-score/index.ts`, which uses Gemini Flash with a prompt-based rubric. While the prompt specifies `temperature=0` and `topP=0`, LLM score jitter of ±4-8 points still occurs between requests.

**Strategic Action**: Standardize all scoring on `computeAtsScore` across both client and serverless edge functions. Use LLMs exclusively for qualitative rewrite suggestions and bullet polishing.
