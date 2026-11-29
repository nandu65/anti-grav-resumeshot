# Authenticated Rezi Technical Analysis & Internal Mechanics

**Document ID**: RS-P2A-REZI-02  
**Target Platform**: https://app.rezi.ai/  
**User Context**: Authenticated User `Nandu` (`nandunaidu.hr@gmail.com`)  
**Account State**: Active Free Tier (1 Resume Quota, 10 AI generations)  
**Investigation Standard**: Verified via Authenticated Session, Network Traces, Next.js Bundle Inspection  

---

## 1. Internal Application Topology & MCP Integration

Rezi's application is built as a **Next.js SPA** communicating with Go microservices hosted on Google Cloud Run. Crucially, our inspection revealed that Rezi provides its own **Model Context Protocol (MCP) server** (`https://www.rezi.ai/rezi-docs/resume-mcp-server`), allowing autonomous AI agents to parse, update, and tailor resumes programmatically.

```mermaid
flowchart TD
    User[Browser Client] -->|HTTPS / Next.js SPA| Cloudflare[Cloudflare Edge]
    Cloudflare --> NextSSR[Next.js Application Gateway]
    
    subgraph Rezi Backend Architecture
        NextSSR --> ResumesAPI[/dashboard/resumes]
        NextSSR --> AgentAPI[/dashboard/agent]
        NextSSR --> JobSearchAPI[/dashboard/job-search]
        NextSSR --> MCPGateway[Rezi Resume MCP Server Gateway]
        NextSSR --> GoWorkers[Google Cloud Run Go Microservices]
    end
    
    MCPGateway <--> AIModels[OpenAI / Claude LLM Models]
    GoWorkers --> Firestore[(Google Cloud Firestore)]
```

---

## 2. Authenticated Dashboard & Feature Audit

### 1. Features Discovered in Live Session:
- **Resumes Dashboard** (`/dashboard/resumes`): Workspace for organizing resumes, cover letters, and resignation letters.
- **AI Resume Agent** (`/dashboard/agent`): Autonomous agent workflow that scans target job descriptions, identifies skill gaps, and auto-rewrites bullet points.
- **Targeted Resume Creation**:
  - Prompts candidate for `Target Job Title`, `Experience Level` (Student, Junior, Mid, Senior, Director), and `Target Job Description`.
- **Sample Library** (`/dashboard/samples/library`): 300+ pre-formatted ATS resume samples.
- **Review My Resume** (`/dashboard/review/new`): Dedicated manual and automated ATS audit tool.

### 3. The Rezi Score (0–100) Mechanics:
1. **Bullet Point Tripartite Formula**:
   $$\text{Bullet Adherence} = \frac{\sum \text{Bullets matching } [\text{Action Verb} + \text{Context} + \text{Metric}]}{\text{Total Bullets}}$$
2. **Layout Compliance**: 100% single-column layout, standard margins ($0.5" \text{ to } 0.75"$), standard system fonts (Calibri, Roboto, Garamond).
3. **Keyword Density & Gap Analysis**: Calculates TF-IDF similarity between resume text and job description keywords.
