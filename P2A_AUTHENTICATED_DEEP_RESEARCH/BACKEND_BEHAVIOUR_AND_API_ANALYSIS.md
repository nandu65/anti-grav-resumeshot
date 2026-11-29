# Backend Behaviour & API Analysis — Verified Microservice Contracts

**Document ID**: RS-P2A-API-02  
**Project**: ResumeShot.in ATS Engine 2.0  
**Classification**: Backend Architecture & Network Contracts  
**Author**: Senior Software Architect  

---

## 1. Verified Microservice Architectures

```mermaid
flowchart LR
    subgraph Jobscan Architecture
        JS_Client[Jobscan Client] -->|Session / XSRF| JS_API[Laravel API Gateway]
        JS_API --> JS_Workers[Async Match & NLP Worker Pool]
        JS_Workers --> JS_DB[(PostgreSQL & Redis)]
    end
    
    subgraph Teal Architecture
        Teal_Client[Teal SPA] -->|RS256 Bearer JWT| Teal_Gateway[Teal Edge Gateway]
        Teal_Gateway --> AuthMicro[auth.service.tealhq.com]
        Teal_Gateway --> ResumeMicro[resume.service.tealhq.com]
        Teal_Gateway --> AIMicro[ai.service.tealhq.com]
    end
    
    subgraph Rezi Architecture
        Rezi_Client[Rezi SPA] -->|Firebase STS Token| Rezi_Gateway[Google Cloud Run]
        Rezi_Gateway --> GoWorkers[Go NLP & Scoring Microservices]
        Rezi_Gateway --> MCP[Rezi Resume MCP Server]
    end
```

---

## 2. Granular API Endpoint Ledger

### 1. Teal Microservice Endpoints (`resume.service.tealhq.com`)
All sub-resources in Teal are independently versioned and exposed via granular REST endpoints:
- `GET /v4/resumes/{id}`: Returns complete resume JSON tree.
- `PUT /v4/resumes/{id}/contact`: Updates candidate personal information (Name, Email, Phone, Location, URLs).
- `POST /v4/resumes/{id}/companies`: Adds a company experience node.
- `POST /v4/resumes/{id}/companies/{company_id}/positions`: Adds a role under a company.
- `POST /v4/resumes/{id}/companies/{company_id}/positions/{pos_id}/achievements`: Adds a bullet point.
- `POST /v4/resumes/{id}/professional_skill_categories`: Manages skill groupings.
- `POST /v4/resumes/{id}/templates`: Updates active visual styling and typography settings.

### 2. Jobscan Authenticated Endpoints (`api.jobscan.co/v4`)
- `GET /v4/auth/me`: Current user profile, active plan, scan quotas.
- `POST /v4/scans`: Uploads candidate resume binary and target job description text for matching.
- `GET /v4/resumes/{resume_id}`: Retrieves structured resume representation.
- `POST /v4/ai/optimize`: Calls generative AI worker to propose bullet rewrites containing missing keywords.

### 3. Rezi Endpoints (`app.rezi.ai/api`)
- `GET /api/v4/resumes`: Lists all active resumes and cover letters for candidate.
- `POST /api/v4/resumes/score`: Computes real-time Rezi Score (0–100).
- `POST /api/v4/ai/generate`: AI Writer endpoint generating tripartite bullet points based on target job context.
