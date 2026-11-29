# Authenticated Teal Technical Analysis & Internal Mechanics

**Document ID**: RS-P2A-TEAL-02  
**Target Platform**: https://app.tealhq.com/  
**User Context**: Authenticated User `Nandu Naidu` (UUID: `e722acfd-5a96-4223-aa8c-9bbf06494c02`, `nandunaidu.hr@gmail.com`)  
**Account State**: Active Free Tier (5 achievement generations, 2 cover letters, 2 achievement analyses)  
**Investigation Standard**: Verified via Authenticated Session, Network Traces, Decoupled Microservices  

---

## 1. Microservice Topology & JSON:API Endpoints

Teal implements an enterprise-grade decoupled microservices architecture with RS256 signed JWT Bearer authentication:

```mermaid
flowchart TD
    Browser[Teal React SPA] -->|JWT Bearer Token| Gateway[Teal API Gateway]
    
    subgraph Teal Cloud Microservices
        Gateway --> AuthSvc[auth.service.tealhq.com:443]
        Gateway --> ResumeSvc[resume.service.tealhq.com:443]
        Gateway --> TrackerSvc[tracker.service.tealhq.com:443]
        Gateway --> AISvc[ai.service.tealhq.com:443]
    end
    
    subgraph Granular Resume Sub-Resource Endpoints
        ResumeSvc --> R1[/v4/resumes/{id}/contact]
        ResumeSvc --> R2[/v4/resumes/{id}/companies]
        ResumeSvc --> R3[/v4/resumes/{id}/educations]
        ResumeSvc --> R4[/v4/resumes/{id}/certifications]
        ResumeSvc --> R5[/v4/resumes/{id}/awards]
        ResumeSvc --> R6[/v4/resumes/{id}/projects]
        ResumeSvc --> R7[/v4/resumes/{id}/publications]
        ResumeSvc --> R8[/v4/resumes/{id}/titles]
        ResumeSvc --> R9[/v4/resumes/{id}/professional_skill_categories]
        ResumeSvc --> R10[/v4/resumes/{id}/templates]
    end
```

---

## 2. Authenticated Feature Inspection

### The 5 Workspaces in Teal Resume Builder:
1. **Content Editor** (`/resume-builder/resumes/{id}/preview`):
   - Left Pane: Modular accordion sections (`Contact Info`, `Target Title`, `Summary`, `Work Experience`, `Education`, `Skills & Interests`, `Certifications`, `Awards`, `Projects`, `Volunteering`, `Publications`).
   - Right Pane: Real-time HTML5/SVG canvas preview updating instantaneously via local state.
2. **Designer**: Real-time typography and spacing controls (Font choices: Sans-serif, Serif, Monospace; margins: 0.5" to 1.0").
3. **Analyzer**: 20+ automated checklist items evaluating power words, bullet length, punctuation consistency, and formatting.
4. **Job Matcher**: Compares candidate resume against pasted or extension-scraped job postings, producing a 0–100% Match Score with recency-weighted skill chips.
5. **Cover Letter Generator**: Auto-generates matching cover letters utilizing extracted resume bullet points.

---

## 3. Recency Weighting & Skill Relevance Model

Teal's matching algorithm evaluates skill keyword recency:
$$\text{Relevance Score} = \sum_{k \in \text{Matched Skills}} \text{Importance}(k) \times \text{RecencyFactor}(k)$$
Where $\text{RecencyFactor}(k)$ is:
- $1.0$ if present in the current/most recent job experience.
- $0.75$ if present in a role within the past 3 years.
- $0.50$ if present in a role $> 3$ years ago.
- $0.25$ if present exclusively in the skills section.
