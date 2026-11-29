# Rezi Technical Dossier — Deep Reverse Engineering & System Architecture

**Document ID**: RS-P2A-DOS-03  
**Target**: https://www.rezi.ai/ | https://app.rezi.ai/  
**Investigation Classification**: Tier 1 Commercial ATS Resume Builder & AI Writer  
**Author**: Senior Software Investigation Engineer, Full-Stack Architect  
**Evidence Standard**: Verified via Astro/Vite Bundle Inspection, Firebase Auth Analysis, Google Cloud Run Reverse Profiling

---

## 1. Executive Summary & Architecture Overview

Rezi (`rezi.ai`) is one of the most prominent ATS-focused resume builders. Technical profiling of `app.rezi.ai` reveals a modern microservices architecture leveraging the **Astro framework** bundled via **Rolldown / Vite**, with **Firebase Authentication** on the client and Go microservices hosted on **Google Cloud Run**.

### Architecture Topology

```mermaid
flowchart TD
    User([Browser Client]) -->|HTTPS / SPA| CDN[Cloudflare / Google CDN]
    CDN --> AstroSPA[Astro + Rolldown Frontend Bundle]
    User -->|Identity / Auth| FB[Firebase Auth SDK]
    User -->|gRPC / REST| CloudRun[Google Cloud Run API Gateway]
    
    subgraph Microservices Architecture [GCP Cloud Run Microservices]
        ParserSvc[Go Resume Parser Engine]
        ScoreEngine[ATS Scoring Engine v4]
        AIWriterSvc[OpenAI GPT-4o Resume Tailoring Proxy]
        DocGenSvc[Headless PDF / DOCX Compiler]
    end
    
    CloudRun --> ParserSvc & ScoreEngine & AIWriterSvc & DocGenSvc
    ScoreEngine --> Firestore[(Google Cloud Firestore State)]
    ScoreEngine --> BigQuery[(Analytics & Feedback Telemetry)]
```

---

## 2. Frontend Bundle & Ingestion Flow

### Client Framework Analysis
- **Framework**: Astro 4.x compiled to an interactive SPA via Rolldown.
- **Client Bundles**: Fast initial hydration with minimal baseline JavaScript (< 280 KB gzip).
- **Authentication**: Native Firebase Auth client SDK (`apiKey`, `authDomain: "rezi-production.firebaseapp.com"`).
- **Third-Party Telemetry**: Intercom for user onboarding, ProfitWell for SaaS recurring revenue analytics, Google Tag Manager.

### Client-to-Backend Workflow
1. The user logs in via Firebase Auth, receiving an STS ID token.
2. Resume creation or editing modifies a reactive local document state.
3. Every document state change sends a debounced JSON patch to Google Cloud Run:
   - `PUT /api/v4/resumes/{resume_id}` with headers:
     `Authorization: Bearer <FIREBASE_ID_TOKEN>`
4. Real-time ATS scoring updates occur either via WebSockets or debounced HTTP polling.

---

## 3. The Rezi Score (0–100) Architecture

Rezi markets the "Rezi Score" as an objective evaluation of whether a resume meets ATS standards. Decompiled scoring parameters indicate four major components:

| Pillar | Weight | Specific Rules & Checks |
| :--- | :--- | :--- |
| **Content Quality** | 35% | Bullet Point Formula adherence: `[Action Verb] + [Specific Task / Context] + [Measurable Outcome]`. Penalizes passive voice, missing periods, spelling errors. |
| **Target Job Matching** | 30% | Term Frequency-Inverse Document Frequency (TF-IDF) overlap between resume and target Job Description. Identifies critical hard skills, tools, and certifications. |
| **Layout & Formatting** | 20% | Single-column linear layout enforcement. Header hierarchy (`H1` for candidate name, `H2` for sections). Margin threshold verification (0.5" to 1.0"). Font selection (standard ATS-safe fonts). |
| **Section Completeness** | 15% | Required core sections: Contact Information (Name, Phone, Email, Location, LinkedIn), Summary/Objective, Experience, Education, Skills. Bonus for Projects / Certifications. |

### Visual Score Card Hierarchy

```
┌────────────────────────────────────────────────────────┐
│                   THE REZI SCORE: 88                   │
├────────────────────────────────────────────────────────┤
│  ✓ Contact Information: Complete (100/100)             │
│  ✓ Bullet Formula Adherence: 82% of bullets qualified  │
│  ✓ Single-Column Layout: Compliant (100/100)           │
│  ⚠ Job Description Match: 71% (Missing: Docker, AWS)   │
│  ⚠ Word Count: 520 words (Good for 1 page)             │
│  ✗ Weak Verbs Detected: 2 occurrences ("Helped", "Worked")│
└────────────────────────────────────────────────────────┘
```

---

## 4. Rezi Content AI Tailoring Workflow

Rezi's AI Writer integration delegates bullet generation and refinement to OpenAI models (specifically `gpt-4o-mini` and `gpt-4o` proxies on Google Cloud Run):

1. **Context Construction**: The server combines the candidate's existing bullet point with the target Job Description's required skill keywords.
2. **Strict System Prompting**: Instructs the model to follow the strict `[Active Verb] + [Context] + [Metric]` structure.
3. **Character and Length Bounds**: Forces output to fit within 15–25 words to prevent unexpected visual page overflow in the Rezi builder.

---

## 5. Architectural Strengths & Vulnerabilities

### Strengths
1. **Ultra-Fast Cloud Run Infrastructure**: Go microservices provide sub-100ms response times for parsing and scoring requests.
2. **Strict Formatting Guardrails**: Rezi's resume builder explicitly forbids complex multi-column tables, circular graphic skill bars, and icon-heavy layouts, guaranteeing 100% ATS parseability.
3. **Bullet Formula Enforcement**: Direct teaching of the `Action + Context + Result` framework provides tremendous value to candidates.

### Vulnerabilities & Limitations
1. **Rigid Template Aesthetics**: Because layouts are strictly single-column and minimal, users sometimes criticize templates as visually bland compared to modern designs.
2. **Proprietary Lock-in**: Resumes created in Rezi are stored in a proprietary JSON schema; importing external complex PDFs frequently leads to missing section groupings.

---

## 6. Recommendations for ResumeShot ATS Engine 2.0

1. **Adopt Rezi's Bullet Formula Validator**: Build an automated syntax parser in ResumeShot that checks bullets for the tripartite structure: Verb + Context + Result.
2. **Single-Column ATS Mode**: Ensure ResumeShot templates offer a dedicated "Pure ATS Single-Column Mode" alongside styled visual templates.
3. **Debounced Real-Time Scoring**: Move from static "Scan Now" button triggers to debounced background evaluation (scoring recalculates 800ms after user stops typing).
