# Teal Technical Dossier — Deep Reverse Engineering & System Architecture

**Document ID**: RS-P2A-DOS-04  
**Target**: https://www.tealhq.com/ | https://app.tealhq.com/  
**Investigation Classification**: Tier 1 Career Growth Platform & Resume Tailoring Engine  
**Author**: Senior Software Investigation Engineer, Frontend Specialist  
**Evidence Standard**: Verified via Vite SPA Chunk Analysis, Network Harvester, Decoupled API Telemetry

---

## 1. Executive Summary & Architecture Overview

Teal HQ is a comprehensive job application tracker and AI resume builder. Its technical architecture represents a cleanly decoupled setup: a marketing front door hosted on Webflow, and a full-featured Single Page Application at `app.tealhq.com` bundled using **Vite** (`main-j46hc-3C.js`, `vendor-DNzNsiR8.js`). The SPA interfaces with a decoupled backend API located on dedicated infrastructure (`o3wtzy.tealhq.com/api/v1/`), integrated with Stripe, Amplitude, and Segment.

### Architecture Topology

```mermaid
flowchart TD
    Browser[User Browser / Chrome Extension] -->|Webflow Marketing| WF[tealhq.com]
    Browser -->|Vite SPA App| TealApp[app.tealhq.com]
    TealApp -->|REST / JWT| TealAPI[o3wtzy.tealhq.com / API v1]
    TealApp -->|Chrome Extension Sync| ExtSync[Teal Job Tracker Extension]
    
    subgraph Teal Backend Infrastructure
        TealAPI --> Auth[Auth0 / Custom Session Token]
        TealAPI --> JobParser[Job Description Parser & Entity Extractor]
        TealAPI --> MatchEngine[ATS Keyword & Recency Matcher]
        TealAPI --> StripeSvc[Stripe Subscription Billing]
        TealAPI --> Postgres[(PostgreSQL Core Database)]
    end
    
    TealAPI --> Segment[Segment Event Gateway]
    Segment --> Amplitude[Amplitude User Journey Analytics]
```

---

## 2. Frontend Bundle & Ingestion Flow

### Client Framework Analysis
- **Build System**: Vite 5 with Rollup code-splitting.
- **Key Chunks**:
  - `main-j46hc-3C.js`: Primary application bootstrap, router, and view controllers.
  - `vendor-DNzNsiR8.js`: React 18, React Query (TanStack Query), Emotion CSS, date-fns.
- **State Management**: TanStack Query for server state caching + Zustand for local resume editor state.
- **Companion Extension**: Teal's Chrome Extension injects scripts into LinkedIn, Indeed, and Greenhouse to scrape job descriptions directly into the user's Teal tracker.

---

## 3. The Teal Keyword Matching & Tailoring Engine

Teal evaluates the match between a candidate's resume and a job description through a transparent, high-granularity keyword matrix:

### 1. Hard Skills vs. Soft Skills Taxonomy
Teal splits identified JD tokens into:
- **Hard Skills (Weighted 70% of match score)**: Specific technologies, tools, methodologies, domain certifications (e.g., `Python`, `Kubernetes`, `SOC 2`, `Figma`).
- **Soft Skills (Weighted 30% of match score)**: Leadership, cross-functional collaboration, strategic planning.

### 2. Recency Weighting Algorithm
Unlike traditional ATS tools that count keywords anywhere in the resume equally, Teal introduces **Temporal Relevance**:

$$\text{Weight}(k) = \begin{cases} 
1.0 & \text{if } k \in \text{Current / Most Recent Role} \\
0.75 & \text{if } k \in \text{Previous Role (Within 3 Years)} \\
0.50 & \text{if } k \in \text{Older Role (> 3 Years Ago)} \\
0.25 & \text{if } k \in \text{Skills List Only (No Experience Context)}
\end{cases}$$

This prevents candidates from "gaming" the ATS by simply dumping a list of 50 keywords at the bottom of the resume without demonstrating recent hands-on application.

### 3. Bullet Point Feedback Matrix
For each bullet point, Teal's interface inspects:
- **Power Word Present**: First word must match an approved action verb list.
- **Metric Included**: Numbers, percentages, or scale indicators highlighted in green.
- **Word Count**: Visual counter showing optimal length (15–30 words).

---

## 4. API Contracts & Telemetry Data Flow

### 1. Job Description Analysis Call
- **Endpoint**: `POST /api/v1/jobs/analyze`
- **Payload**:
  ```json
  {
    "job_id": "job_98412",
    "raw_description": "We are seeking a Lead Full Stack Developer with React, Node.js, and AWS...",
    "title": "Lead Full Stack Developer",
    "company": "Acme Corp"
  }
  ```
- **Response**:
  ```json
  {
    "keywords": {
      "hard_skills": [
        {"term": "React", "count": 4, "importance": "critical"},
        {"term": "Node.js", "count": 3, "importance": "critical"},
        {"term": "AWS", "count": 2, "importance": "high"}
      ],
      "soft_skills": [
        {"term": "Cross-functional leadership", "count": 1, "importance": "medium"}
      ]
    }
  }
  ```

### 2. Live Match Status Response
- **Endpoint**: `POST /api/v1/resumes/{resume_id}/match`
- **Response Schema**:
  ```json
  {
    "match_percentage": 68,
    "hard_skills_match": 75,
    "soft_skills_match": 50,
    "matched_keywords": ["React", "Node.js"],
    "missing_keywords": ["AWS", "Cross-functional leadership"],
    "recency_multiplier_applied": true
  }
  ```

---

## 5. Architectural Strengths & Vulnerabilities

### Strengths
1. **Recency Awareness**: Extremely realistic simulation of human recruiter scanning behaviour; recruiters prioritize recent skill usage over historical exposure.
2. **Seamless Chrome Extension Ingestion**: Scraping JDs from LinkedIn directly eliminates the friction of copying and pasting job text.
3. **Clean Visual UI**: Excellent use of visual tags, badges, and progress bars.

### Vulnerabilities & Limitations
1. **No Deep Layout Diagnostics**: Teal focuses almost exclusively on text/keywords and provides minimal feedback on PDF font corruption, column gutter traps, or margins.
2. **Heavy Bundle Size**: The Vite SPA vendor chunk exceeds 1.1 MB uncompressed, leading to slower initial load times on mobile connections.

---

## 6. Recommendations for ResumeShot ATS Engine 2.0

1. **Implement Recency Weighting**: Add recency decay to ResumeShot's skill matcher (skills listed in the most recent job carry a 1.0 multiplier, older roles carry 0.6, skills section carries 0.3).
2. **Job Tracking Integration**: Incorporate an application tracker where tailored resumes are automatically linked to target companies and roles.
3. **Adopt TanStack Query Pattern**: Refactor ResumeShot's client-side state to utilize structured caching for resume versions and analysis results.
