# Scoring Methodology (Three Independent Engines)

**Scoring Configuration Version**: `2.0.0` (`src/lib/ats-engine-v2/scoring/scoringConfig.ts`)

ATS Engine 2.0 deliberately separates resume evaluation into **three independent 0–100 scores** rather than a single composite number.

## 1. Score A: Job Compatibility (0–100)
Evaluates **purely qualification alignment**. Formatting and writing style never reduce Score A. Omitted (`null`) in `general_audit` mode (no JD) and set to `0` with `unavailableReason` if `diagnostics.status === "unreadable"`.

| Subcomponent | Base Weight | Applicable Handling |
| :--- | :---: | :--- |
| Mandatory Requirements | 40 | Redistributed if JD specifies none |
| Preferred Requirements | 15 | Redistributed if JD specifies none |
| Relevant Experience | 20 | Years/seniority alignment (internships 0.5x for entry roles) |
| Responsibility Alignment | 10 | Redistributed if JD has no responsibility section |
| Education & Certifications | 10 | Supports `OR equivalent experience` & professional charters |
| Explicit Eligibility | 5 | Redistributed if no eligibility constraints in JD |

Match Classification Multipliers:
- `direct_match`: `1.00`
- `equivalent_match`: `0.95`
- `contextually_supported`: `0.80`
- `transferable_related`: `0.45`
- `partially_matched`: `0.40`
- `mentioned_without_evidence`: `0.30` (skill-stuffing penalty)
- `uncertain`: `0.20`
- `missing_evidence`: `0.00`

## 2. Score B: ATS Readiness (0–100)
Evaluates **purely technical parseability and layout compatibility**:
- Text Extraction & Integrity: `30`
- Reading Order & Layout: `20` (does NOT penalize clean multi-column layouts unless interleaving risk is present)
- Section Recognition: `20`
- Contact Extraction: `15`
- Date Extraction & Consistency: `15`

## 3. Score C: Recruiter Quality (0–100)
Evaluates **clarity, impact, and career-level fit** without arbitrary pronoun penalties or rigid metric-in-every-bullet rules:
- Achievement & Outcome Quality (quantified INR/USD/EUR/%/volume + qualitative outcomes): `30`
- Action Verb Strength & Variety: `20`
- Clarity & Readability: `20`
- Consistency & Authenticity (tense consistency, no duplicates, no title inflation): `15`
- Career-Level Appropriateness: `15`
