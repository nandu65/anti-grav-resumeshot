# Missing Features & Growth Opportunities

## Executive Summary
This document catalogs high-value features found in leading commercial ATS platforms (Jobscan, Teal, Resume Worded, Rezi, Kickresume) that are currently absent from ResumeShot.in, ranked by strategic implementation priority.

---

## 1. High-Impact Missing Features Matrix

| # | Feature Name | Primary Competitor Reference | User Impact | Implementation Complexity | Strategic Priority |
| :-: | :--- | :--- | :---: | :---: | :---: |
| 1 | **Chrome Extension for 1-Click Job Saving** | Teal / Jobscan | **Transformative** | Medium | **P4 (High)** |
| 2 | **Repetition & Overused Words Detector** | Resume Worded | **High** | Low | **P3 (Quick Win)**|
| 3 | **LinkedIn Profile Optimizer & Headline Gen**| Jobscan / Kickresume | **High** | Medium | **P4 (High)** |
| 4 | **Interactive Mock Interview Q&A Generator** | Rezi / Enhancv | **High** | Low | **P3 (Quick Win)**|
| 5 | **Shareable Web Resume Portfolio Link** | Kickresume / RxResu.me| **Medium** | Low | **P4 (Medium)** |
| 6 | **Built-in Spellcheck & Grammar Linter** | Resume.io | **Medium** | Medium | **P4 (Medium)** |
| 7 | **Salary Estimator & Negotiation Insights** | Kickresume / Levels.fyi| **Medium** | Medium | **P5 (Future)** |
| 8 | **Multi-Language Translation & Localization** | Resume.io / RxResu.me | **Medium** | Medium | **P5 (Future)** |
| 9 | **Custom Domain Hosting for Web Resumes** | Enhancv / Standard Resume| **Low** | High | **P5 (Future)** |

---

## 2. Feature Specifications for High-Priority Additions

### 1. Chrome Extension for 1-Click Job Saving
* **Concept**: A manifest v3 browser extension that injects a small "Save to ResumeShot" button on LinkedIn, Indeed, Glassdoor, and Naukri job postings.
* **Mechanism**:
  - Automatically scrapes Job Title, Company, Location, Salary, and Raw Job Description text from the DOM.
  - Sends payload to `public.job_applications` table via Supabase REST API.
  - Opens ResumeShot with pre-filled JD ready for 1-click ATS tailoring.

### 2. Repetition & Overused Buzzwords Detector
* **Concept**: A real-time analysis panel in the Resume Builder identifying tired cliches and repetitive words:
  - Cliche flags: "team player", "hardworking", "go-getter", "detail-oriented", "synergy", "think outside the box".
  - Frequency warning: Flags any verb or adjective repeated more than 3 times (e.g. "managed" appearing 6 times).
  - Alternative suggestions: Contextual synonyms (e.g. "orchestrated", "spearheaded", "directed").

### 3. Interactive Mock Interview Q&A Generator
* **Concept**: Leverages the existing `CompanyBriefTool.tsx` backend to create an interactive flashcard or simulated interview tool based on the specific job requirements and resume bullet claims.
* **Outputs**:
  - 5 Behavioral questions (STAR format).
  - 5 Technical / Domain questions.
  - 3 Weakness / Gap questions challenging the candidate on missing skills.
