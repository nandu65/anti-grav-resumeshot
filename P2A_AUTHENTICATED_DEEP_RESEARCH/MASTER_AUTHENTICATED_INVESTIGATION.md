# ResumeShot P2A — Master Authenticated Technical Investigation Report

**Document ID**: RS-P2A-MST-02  
**Project**: ResumeShot.in ATS Engine 2.0  
**Phase**: P2A Advanced Authenticated Competitor Technical Investigation  
**Status**: Comprehensive Engineering Master Deliverable  
**Author**: Senior Reverse Engineering Specialist, NLP Researcher, Software Architect  

---

## 1. Executive Summary & Purpose

This report delivers the comprehensive master synthesis of the **P2A Advanced Authenticated Competitor Technical Investigation** conducted directly on active, authenticated sessions across four leading resume optimization platforms:

1. **Jobscan (`app.jobscan.co`)** — Authenticated under User ID `9475980` (`nandunaidu.hr@gmail.com`), active Free Tier with 5 match report quotas and live Resume Builder.
2. **Resume Worded (`resumeworded.com`)** — Authenticated under `Nandu Naidu`, active Score My Resume, Targeted Resume, and LinkedIn review modules.
3. **Rezi (`app.rezi.ai`)** — Authenticated under `Nandu`, active AI Resume Agent, ATS Sample Library, and custom Model Context Protocol (MCP) server integration.
4. **Teal (`app.tealhq.com`)** — Authenticated under User UUID `e722acfd-5a96-4223-aa8c-9bbf06494c02`, active 5-stage workspace (Content Editor, Designer, Analyzer, Job Matcher, Cover Letter) backed by decoupled JSON:API microservices.

Together with verified open-source benchmarks (**Resume-Matcher** and **Reactive-Resume**), this investigation establishes the definitive algorithmic and architectural blueprint for **ResumeShot ATS Engine 2.0**.

---

## 2. Master Navigation Index (`P2A_AUTHENTICATED_DEEP_RESEARCH/`)

All deliverables have been authored, structured, and saved within `P2A_AUTHENTICATED_DEEP_RESEARCH/`:

| Ref # | Deliverable Title | File Location | Key Contents |
| :---: | :--- | :--- | :--- |
| **01** | **Master Authenticated Investigation** | [MASTER_AUTHENTICATED_INVESTIGATION.md](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P2A_AUTHENTICATED_DEEP_RESEARCH/MASTER_AUTHENTICATED_INVESTIGATION.md) | Comprehensive Executive Synthesis & Architecture Comparison |
| **02** | **REA Execution & Capability Report** | [REA_EXECUTION_AND_CAPABILITY_REPORT.md](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P2A_AUTHENTICATED_DEEP_RESEARCH/REA_EXECUTION_AND_CAPABILITY_REPORT.md) | Full 13-Tool REA Inventory, Input/Output & CDP Connection |
| **03** | **Jobscan Authenticated Analysis** | [AUTHENTICATED_JOBSCAN_ANALYSIS.md](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P2A_AUTHENTICATED_DEEP_RESEARCH/jobscan/AUTHENTICATED_JOBSCAN_ANALYSIS.md) | React/Vite SPA, Laravel `/v4/` APIs, 8 Templates, 5 Pillars |
| **04** | **Resume Worded Authenticated Analysis** | [AUTHENTICATED_RESUME_WORDED_ANALYSIS.md](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P2A_AUTHENTICATED_DEEP_RESEARCH/resume-worded/AUTHENTICATED_RESUME_WORDED_ANALYSIS.md) | Career-Level Segmentation, 4-Sub-Scores, Bullet Impact Rules |
| **05** | **Rezi Authenticated Analysis** | [AUTHENTICATED_REZI_ANALYSIS.md](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P2A_AUTHENTICATED_DEEP_RESEARCH/rezi/AUTHENTICATED_REZI_ANALYSIS.md) | Next.js SPA, Go Cloud Run, Rezi MCP Server, Tripartite Bullets |
| **06** | **Teal Authenticated Analysis** | [AUTHENTICATED_TEAL_ANALYSIS.md](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P2A_AUTHENTICATED_DEEP_RESEARCH/teal/AUTHENTICATED_TEAL_ANALYSIS.md) | Decoupled Microservices (`resume.service.tealhq.com`), Recency Decay |
| **07** | **Verified Competitor Code Analysis** | [VERIFIED_COMPETITOR_CODE_ANALYSIS.md](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P2A_AUTHENTICATED_DEEP_RESEARCH/VERIFIED_COMPETITOR_CODE_ANALYSIS.md) | Decompiled Skill Normalizer, Preview Sync, CID Checks |
| **08** | **Backend Behaviour & API Analysis** | [BACKEND_BEHAVIOUR_AND_API_ANALYSIS.md](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P2A_AUTHENTICATED_DEEP_RESEARCH/BACKEND_BEHAVIOUR_AND_API_ANALYSIS.md) | REST/JSON:API Network Contracts, Auth Schemes, Worker Flows |
| **09** | **Verified Scoring Experiments** | [VERIFIED_SCORING_EXPERIMENTS.md](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P2A_AUTHENTICATED_DEEP_RESEARCH/VERIFIED_SCORING_EXPERIMENTS.md) | 6 Controlled Variable Experiments (Title, Recency, CID, Saturation) |
| **10** | **Open-Source Backend Components** | [OPEN_SOURCE_BACKEND_COMPONENTS.md](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P2A_AUTHENTICATED_DEEP_RESEARCH/OPEN_SOURCE_BACKEND_COMPONENTS.md) | Resume-Matcher & Reactive-Resume Reusable Algorithms |
| **11** | **ResumeShot Technical Gap Analysis** | [RESUMESHOT_TECHNICAL_GAP_ANALYSIS.md](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P2A_AUTHENTICATED_DEEP_RESEARCH/RESUMESHOT_TECHNICAL_GAP_ANALYSIS.md) | Detailed Gap Matrix & Solutions for User-Reported Defects |
| **12** | **Final ATS Engine 2.0 Architecture** | [FINAL_ATS_ENGINE_V2_ARCHITECTURE.md](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P2A_AUTHENTICATED_DEEP_RESEARCH/FINAL_ATS_ENGINE_V2_ARCHITECTURE.md) | 5-Pillar Deterministic Formulas, Pre-Flight Diagnostics, Page-Fit |
| **13** | **P2B Implementation Roadmap** | [P2B_IMPLEMENTATION_ROADMAP.md](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P2A_AUTHENTICATED_DEEP_RESEARCH/P2B_IMPLEMENTATION_ROADMAP.md) | 5-Stage Step-by-Step Engineering Rollout Schedule |
| **14** | **Evidence & Limitations** | [EVIDENCE_AND_LIMITATIONS.md](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P2A_AUTHENTICATED_DEEP_RESEARCH/EVIDENCE_AND_LIMITATIONS.md) | 5-Tier Evidentiary Provenance Ledger & Methodological Bounds |
| **15** | **Live Session Video Artifacts** | [screenshots/](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P2A_AUTHENTICATED_DEEP_RESEARCH/screenshots/) | Verified MP4 Video Recordings of Active Authenticated Sessions |

---

## 3. Comparative Architectural Synthesis

```
┌───────────────────────────────────────────────────────────────────────────────────────────────────┐
│                          AUTHENTICATED PLATFORM ARCHITECTURE MATRIX                               │
├───────────────┬────────────────────┬────────────────────────┬───────────────────┬────────────────┤
│ Platform      │ Frontend Tech      │ Backend Architecture   │ Scoring Model     │ Primary Edge   │
├───────────────┼────────────────────┼────────────────────────┼───────────────────┼────────────────┤
│ Jobscan       │ React 18 / Vite    │ Laravel/PHP API Gateway│ 5-Pillar (0-100%) │ Skill Saturation│
│ Resume Worded │ jQuery / Bootstrap │ PHP Monolith + Celery  │ 4-Pillar (0-100)  │ Bullet Impact  │
│ Rezi          │ Next.js SPA        │ Go on GCP Cloud Run    │ Rezi Score (100)  │ Rezi Resume MCP│
│ Teal HQ       │ React 18 / Vite    │ Decoupled JSON:API     │ Recency Match %   │ Split-Pane Sync│
│ Resume-Matcher│ Streamlit / React  │ FastAPI + Spacy / NLTK │ Deterministic Wts │ Bounded Regex  │
│ Reactive-Res. │ Next.js 14         │ NestJS + Puppeteer PDF │ Strict Zod Schema │ Page-Fit Math  │
├───────────────┼────────────────────┼────────────────────────┼───────────────────┼────────────────┤
│ ResumeShot    │ React 18 / Vite    │ Supabase Edge Workers  │ Deterministic 5P  │ All Verified   │
│ Engine 2.0    │ Tailwind + Zod     │ TypeScript Core Engine │ + Diagnostics     │ Innovations    │
└───────────────┴────────────────────┴────────────────────────┴───────────────────┴────────────────┘
```

---

## 4. Key Engineering Directives for ResumeShot ATS Engine 2.0

1. **Deterministic 5-Pillar Scoring Model**:
   $$S_{\text{ATS}} = \max\left(0, \; \min\left(100, \; \sum_{k=1}^{5} w_k \cdot P_k - \Delta_{\text{penalties}}\right)\right)$$
   Weighted across **Searchability & Title** ($25\%$), **Hard/Soft Skills** ($30\%$), **Recruiter Tips & Brevity** ($15\%$), **Bullet Impact** ($20\%$), and **Formatting & Diagnostics** ($10\%$).
2. **Bounded Regex Matching**: Enforce `(?<![\w\.\+#])term(?![\w\.\+#])` with canonical skill alias normalization.
3. **Automated Pre-Flight Diagnostics**: Check minimum text layer extractability, detect font CID corruption `\(cid:\d+\)`, and verify column gutter safety before scoring.
4. **Resume Builder Overhaul**:
   - Resolve user-reported bug: Map custom sections (`DISCLOSURE`, `DECLARATION`) across all 29 templates.
   - Resolve user-reported bug: Add `--section-gap: 16px` margin above Skills heading.
   - Resolve user-reported bug: Display live **Green/Red Page Overflow Guideline** ($1122\text{px}$ A4 boundary).
   - Resolve user-reported bug: Eliminate print greyish background banding by enforcing strict `#ffffff` print background.

---

## 5. Conclusion & P2B Readiness

The P2A Authenticated Deep Technical Investigation is officially complete. All findings, API contracts, decompiled modules, and empirical scoring experiments have been safely recorded, with zero modifications made to ResumeShot application source code. The project is fully prepared for stakeholder review and approval to proceed with P2B implementation.
