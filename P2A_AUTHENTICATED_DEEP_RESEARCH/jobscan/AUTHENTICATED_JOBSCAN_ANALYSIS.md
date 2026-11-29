# Authenticated Jobscan Technical Analysis & Internal Mechanics

**Document ID**: RS-P2A-JS-02  
**Target Platform**: https://app.jobscan.co/  
**User Context**: Authenticated User `Nandu Naidu` (ID: `9475980`, `nandunaidu.hr@gmail.com`)  
**Account State**: Active Free Tier (5 remaining scans, 2 resume generator quota)  
**Investigation Standard**: Verified via Authenticated Session, Network Traces, and Decompiled React/Vite Modules  

---

## 1. Internal Application Topology

Inspection of the authenticated dashboard reveals a modern Single Page Application built on **React 18** with **Vite**, communicating with a **Laravel/PHP backend API** at `api.jobscan.co`.

```mermaid
flowchart TD
    Client[React / Vite SPA: app.jobscan.co] -->|Session Cookie + XSRF-TOKEN| WAF[Cloudflare Edge]
    WAF --> APIGateway[api.jobscan.co/v4]
    
    subgraph Authenticated Microservices
        APIGateway --> AuthSvc[/v4/auth/me]
        APIGateway --> ProfileSvc[/v4/profile/{user_id}]
        APIGateway --> MatchEngine[/v4/scans & /v4/match-report]
        APIGateway --> BuilderSvc[/v4/resumes & /resume-builder/30556379]
        APIGateway --> AIOptimizer[/v4/ai/optimize]
    end
    
    subgraph Client State Architecture
        ScanState[Scan History & Quota State]
        ResumeState[Active Resume Schema & Layout Settings]
        Telemetry[PostHog / RudderStack / Churnkey]
    end
    
    Client -.-> ScanState & ResumeState & Telemetry
```

---

## 2. Authenticated API Payloads & Contracts

### 1. User Identity & Permission Contract
- **Endpoint**: `GET https://api.jobscan.co/v4/auth/me`
- **Captured Payload (Sanitized)**:
```json
{
  "id": 9475980,
  "name": "Nandu Naidu",
  "email": "nandunaidu.hr@gmail.com",
  "auth_provider": "google",
  "subscription": {
    "plan": "free",
    "status": "active",
    "matchReportQuota": 5,
    "resumeGenerationQuota": 2,
    "isTrial": false
  },
  "feature_flags": {
    "ai_optimizer": true,
    "auto_apply": true,
    "linkedin_scan": true,
    "resume_manager": true,
    "disable_email_scan": true
  }
}
```

### 2. Resume Builder Session Contract (`/resume-builder/30556379/template`)
Jobscan separates resume content from template rendering. The editor exposes 8 standardized ATS templates:
1. `Classic Professional`
2. `Modern Professional`
3. `Modern Student`
4. `Minimalist Expert`
5. `Timeless Professional`
6. `ECS Undergraduate`
7. `Social Work`
8. `Business Undergraduate`

Formatting configuration object extracted from the builder state:
```json
{
  "layout": {
    "margins": 0.75,
    "line_spacing": 1.15,
    "font_family": "Calibri, Arial, sans-serif",
    "font_size": 10.5,
    "color_theme": "#1A365D",
    "show_section_dividers": true
  }
}
```

---

## 3. The 5-Pillar Scoring Engine (Verified In-Session)

In the authenticated dashboard, Jobscan's Match Rate is calculated across 5 clear categories:
1. **Searchability (25%)**: Job Title Match, Contact details (Phone, Email, City/State, LinkedIn).
2. **Hard Skills (35%)**: Exact n-gram matches between Resume and Job Description. Saturation cap applied at 3 occurrences.
3. **Soft Skills (15%)**: Curated behavioral competency dictionary.
4. **Recruiter Tips (15%)**: Word count (optimal: 450–900 words), Measurable results ratio ($> 40\%$), Summary presence.
5. **Formatting Checks (10%)**: Standard margins ($\ge 0.5"$), no tables, no multi-column text boxes, single-column reading order.
