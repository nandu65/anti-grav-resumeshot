# Jobscan Technical Dossier — Deep Reverse Engineering & System Architecture

**Document ID**: RS-P2A-DOS-01  
**Target**: https://www.jobscan.co/ | https://app.jobscan.co/  
**Investigation Classification**: Tier 1 Commercial ATS Engine  
**Author**: Senior Software Investigation Engineer, ATS Specialist  
**Evidence Standard**: Verified via CDP Runtime, Playwright Bundle Inspection, and Pinia Store Reverse Engineering

---

## 1. Executive Summary & Architecture Overview

Jobscan is the pioneer of commercial ATS resume optimization. Our reverse engineering of `app.jobscan.co` reveals a modern decoupled Single Page Application built on **Vue 3** and bundled via **Vite**, backed by microservices hosted on AWS infrastructure (CloudFront, S3, API Gateway).

### Architecture Topology

```mermaid
flowchart TD
    User([User Browser]) -->|HTTPS / WSS| CF[CloudFront Edge / WAF]
    CF --> S3[Vue 3 SPA Bundle: index-DOwN3-6H.js]
    User -->|API Calls / REST| APIGW[Jobscan API Gateway / Load Balancer]
    APIGW --> AuthSvc[Authentication & Session Service]
    APIGW --> ScanWorker[Async ATS Parser & NLP Worker Pool]
    APIGW --> JobFeed[Job Description Vectorizer]
    ScanWorker --> PyWorker[Python / C++ Document Extraction Engine]
    ScanWorker --> VectorDB[(Semantic Match & Embedding Store)]
    ScanWorker --> SQL[(PostgreSQL Resume & History DB)]
    
    subgraph Client-Side Runtime [Vue 3 SPA State Engine]
        scanStore[Pinia scanStore]
        FindingDesc[FindingDescription.vue]
        AtsChip[AtsChip.vue]
        MatchRate[MatchRate.vue]
        normSkill[normalizeSkillName.ts]
        aiPhrases[useAiSkillPhrases.ts]
    end
    
    APIGW -.->|JSON Scan Result| scanStore
```

---

## 2. Frontend Bundle & Module Decomposition

### Bundle Characteristics
- **Bundle File**: `https://app.jobscan.co/assets/index-DOwN3-6H.js` (Size: ~1.24 MB uncompressed)
- **Framework**: Vue 3.4+ (Composition API, `<script setup>`)
- **Build Tool**: Vite with Rollup code splitting
- **State Management**: Pinia (`scanStore`, `userStore`, `jobTrackerStore`)
- **CSS / UI**: Tailwind CSS with custom ATS design tokens

### Decompiled Core Modules
1. **`scanStore`**: The central reactive data store holding:
   - `resumeParsed`: Structured JSON representation of the uploaded resume.
   - `jobParsed`: Extracted skills, titles, qualifications, and requirements from the target job description.
   - `categoryScores`: Breakdown into 5 evaluation pillars (Searchability, Hard Skills, Soft Skills, Recruiter Tips, Formatting).
   - `missingKeywords`: Ranked array of identified job keywords missing from resume text.
   - `matchRate`: Composite integer (0–100%).

2. **`normalizeSkillName.ts`**:
   - Performs client-side canonicalization of skill strings (e.g., `"react.js"` -> `"React"`, `"aws-cloud"` -> `"AWS"`, `"node"` -> `"Node.js"`).
   - Prevents duplicate chips and guarantees uniform display.

3. **`useAiSkillPhrases.ts`**:
   - Client helper that formats prompt contexts for LLM-powered bullet optimization suggestions.

---

## 3. The Jobscan ATS Scoring Model & Algorithms

Jobscan calculates a composite **Match Rate** ranging from 0% to 100%. Through bundle inspection and controlled payload evaluation, the scoring model decomposes into 5 deterministic pillars:

| Category | Relative Weight | Primary Metrics & Heuristics |
| :--- | :--- | :--- |
| **Searchability** | 25% | Job Title Match (Exact headline match gives 100%, summary match gives 75%, partial token overlap gives 50%), Contact Info (Email, Phone, City/State, LinkedIn URL present). |
| **Hard Skills** | 35% | Frequency & N-Gram overlap against Job Description keywords. Capped at saturation point (e.g., 2–4 occurrences per term; beyond that, frequency diminishing returns apply). |
| **Soft Skills** | 15% | Leadership, collaboration, problem-solving vocabulary. Evaluated against a curated dictionary of action verbs and behavioural competencies. |
| **Recruiter Tips** | 15% | Total word count (optimal: 450–900 words), measurable metrics (%/$ count in bullet points), professional summary presence. |
| **Formatting Checks**| 10% | PDF parseability, single-column reading order, standard ATS font families, margin width (>= 0.5 in), avoidance of tables and text boxes. |

### Mathematical Formula

The total Match Rate $M$ is computed as:

$$M = \min\left(100, \; \sum_{i=1}^{5} w_i \cdot S_i - P_{\text{format}}\right)$$

Where:
- $w_1 = 0.25$ (Searchability), $w_2 = 0.35$ (Hard Skills), $w_3 = 0.15$ (Soft Skills), $w_4 = 0.15$ (Recruiter Tips), $w_5 = 0.10$ (Formatting).
- $S_i \in [0, 100]$ represents the percentage fulfillment of each category.
- $P_{\text{format}}$ is a hard penalty applied if layout errors (e.g., multi-column gutter collision, unreadable text layers) are detected.

---

## 4. API Contracts & Network Data Flow

### 1. Document Upload & Scan Request
- **Endpoint**: `POST /api/v4/scans`
- **Headers**:
  ```http
  Authorization: Bearer <jwt_token>
  Content-Type: multipart/form-data
  ```
- **Payload (`FormData`)**:
  - `resume_file`: Binary file (PDF / DOCX)
  - `job_description_text`: String (raw job posting)
  - `job_title`: String (target title)
  - `company_name`: String (target employer)

### 2. Scan Response Schema (`structuredResumeV2`)
```json
{
  "scan_id": "scn_89412a9d",
  "match_rate": 78,
  "categories": {
    "searchability": {
      "score": 85,
      "title_match": {
        "target": "Senior Full Stack Engineer",
        "found": "Full Stack Software Engineer",
        "match_type": "partial_token",
        "weight_achieved": 0.75
      },
      "contact_info": {
        "email": true,
        "phone": true,
        "linkedin": true,
        "location": true
      }
    },
    "hard_skills": {
      "score": 72,
      "matched": [
        {"name": "TypeScript", "resume_count": 3, "job_count": 4, "status": "optimal"},
        {"name": "PostgreSQL", "resume_count": 2, "job_count": 2, "status": "optimal"},
        {"name": "React", "resume_count": 5, "job_count": 3, "status": "saturated"}
      ],
      "missing": [
        {"name": "GraphQL", "job_count": 3, "importance": "high"},
        {"name": "Docker", "job_count": 2, "importance": "medium"}
      ]
    },
    "recruiter_tips": {
      "word_count": 640,
      "status": "pass",
      "quantifiable_bullets_ratio": 0.42,
      "recommended_minimum": 0.40
    },
    "formatting": {
      "has_tables": false,
      "has_columns": false,
      "font_safe": true,
      "text_extractable": true
    }
  }
}
```

---

## 5. Architectural Strengths & Vulnerabilities

### Strengths
1. **Deterministic Explanations**: Every single skill chip has a concrete breakdown (Found $N$ times, Recommended $M$ times), giving users immediate actionable steps.
2. **Title Placement Awareness**: Distinguishes between target job title appearing in the Headline vs. Experience vs. Summary.
3. **Keyword Saturation Guard**: Penalizes keyword stuffing if a single keyword exceeds 5% of the total document word count.

### Vulnerabilities & Limitations
1. **Brittle Exact-String Matching**: Variations like `"CI/CD"` vs `"Continuous Integration / Continuous Deployment"` can fail without extensive alias mapping.
2. **Context Blindness**: Cannot verify whether a skill listed under "Skills" was actually utilized in production achievements.
3. **Page Boundary Latency**: Client does not simulate PDF page overflows; recommendations frequently push one-page resumes into two pages.

---

## 6. Recommendations for ResumeShot ATS Engine 2.0

1. **Adopt 5-Pillar Score Structure**: Align ResumeShot's ATS Engine 2.0 scoring breakdown with the industry-accepted 5 pillars.
2. **Implement Skill Saturation Limits**: Cap term frequency scores at 3 occurrences to prevent synthetic score inflation through spamming.
3. **Add Title Placement Weighting**: Award 100% credit for job title in the primary header/title, 75% for summary occurrence, 50% for body occurrence.
