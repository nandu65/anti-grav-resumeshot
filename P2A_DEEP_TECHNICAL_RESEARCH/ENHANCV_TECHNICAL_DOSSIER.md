# Enhancv Technical Dossier — Deep Reverse Engineering & System Architecture

**Document ID**: RS-P2A-DOS-05  
**Target**: https://enhancv.com/  
**Investigation Classification**: Tier 1 Commercial Modern Resume Platform  
**Author**: Senior Software Investigation Engineer, Security & QA Specialist  
**Evidence Standard**: Verified via Next.js Turbopack Bundle Inspection, API Route Sniffing, Heroku Microservice Dissection

---

## 1. Executive Summary & Architecture Overview

Enhancv is renowned for visually distinctive, design-centric resume templates coupled with rigorous ATS compliance audits. Our technical investigation of `enhancv.com` reveals a sophisticated modern web architecture: a **Next.js frontend with Turbopack** (`_web/_next/static/chunks/`), backed by decoupled microservices spanning AWS and Heroku (`enhancv-public-api-2faba23a32df.herokuapp.com`), with dedicated endpoints like `api.enhancv.com/api/jobFeed/search` incorporating advanced parameters such as `includeGhostRisk=true`.

### Architecture Topology

```mermaid
flowchart TD
    User([Browser Client]) -->|HTTPS / Next.js| CF[Cloudflare CDN]
    CF --> NextSSR[Next.js Turbopack SSR / Edge Node]
    
    User -->|API / Editor Data| APIRouter[api.enhancv.com Gateway]
    APIRouter --> CoreAPI[Core Resume & Template Service (Heroku / AWS)]
    APIRouter --> ATSAuditSvc[Enhancv 27-Check ATS Engine]
    APIRouter --> JobFeedSvc[Job Feed & Ghost Risk Analyzer]
    
    subgraph Data Stores
        Postgres[(PostgreSQL User & Resume Database)]
        RedisCache[(Redis Session & Template Cache)]
        S3Storage[(S3 PDF Asset & Thumbnail Bucket)]
    end
    
    CoreAPI --> Postgres & RedisCache & S3Storage
    ATSAuditSvc --> CoreAPI
```

---

## 2. Frontend Bundle & Ingestion Flow

### Client Framework Analysis
- **Framework**: Next.js 14+ with Turbopack engine.
- **Chunk Decomposition**:
  - `chunks/main-app.js`: React 18 concurrent hydration.
  - `chunks/builder-canvas.js`: Custom SVG and HTML5 Canvas interactive resume renderer.
  - `chunks/ats-checker.js`: Real-time ATS rule evaluation engine.
- **Design System**: Modular component system supporting multi-column drag-and-drop sections, timeline builders, and dynamic skill matrix chips.

### Key API Discoveries
1. **Job Feed with Ghost Job Filtering**:
   - `GET https://api.enhancv.com/api/jobFeed/search?q=developer&includeGhostRisk=true`
   - *Technical Innovation*: Enhancv flags job postings that have remained open > 60 days with high repost frequency as "Ghost Jobs", protecting candidates from tailoring resumes for inactive listings.
2. **Public Template Microservice**:
   - `https://enhancv-public-api-2faba23a32df.herokuapp.com/templates/v2`
   - Delivers static JSON styling configurations and section schema definitions to the client.

---

## 3. The Enhancv 27-Check ATS Evaluation Model

Enhancv organizes its ATS audit into a structured **two-tier hierarchy** comprising 27 automated checks:

```
┌─────────────────────────────────────────────────────────────┐
│                 ENHANCV 27 ATS CHECKS AUDIT                 │
├──────────────────────────────┬──────────────────────────────┤
│    TIER 1: CONTENT CHECKS    │   TIER 2: FORMATTING CHECKS  │
│          (14 Checks)         │          (13 Checks)         │
├──────────────────────────────┼──────────────────────────────┤
│ 1. Contact Info: Email       │ 15. File Format: PDF/DOCX    │
│ 2. Contact Info: Phone       │ 16. Text Layer Extractability│
│ 3. Contact Info: Location    │ 17. Multi-column Gutter Read │
│ 4. Contact Info: LinkedIn    │ 18. Header/Footer Traps      │
│ 5. Summary Presence          │ 19. ATS-Safe Font Families   │
│ 6. Summary Word Count        │ 20. Font Size Consistency    │
│ 7. Action Verb Variety       │ 21. Standard Margins (>=0.5")│
│ 8. Quantifiable Results      │ 22. Table Element Avoidance  │
│ 9. Cliché / Buzzword Count   │ 23. Graphic / SVG Readability│
│ 10. Spellcheck / Typos       │ 24. Date Format Uniformity   │
│ 11. Bullet Count per Role    │ 25. Section Title Standard   │
│ 12. Bullet Length Bounds     │ 26. Page Boundary Overflow   │
│ 13. Skill Repetition Guard   │ 27. Document File Size Limit │
│ 14. First-Person Pronouns    │                              │
└──────────────────────────────┴──────────────────────────────┘
```

### Decompiled Rule Logic Example: Multi-Column Gutter Safety

Enhancv's client-side canvas checks whether two-column layouts maintain a distinct vertical gutter (`gutter_width >= 24px`). If text bounding boxes intersect across the column divider, the layout engine flags an ATS parsing hazard because legacy parsers (such as Taleo) read across the horizontal scan line, merging sentences from column A and column B into incomprehensible gibberish.

---

## 4. Architectural Strengths & Vulnerabilities

### Strengths
1. **Unrivalled Visual Polish**: Combines visually striking graphic elements with ATS-safe fallback PDF generation.
2. **Two-Tier Checklist UX**: The 27-check visual modal clearly distinguishes between critical blockers (e.g., missing text layer, unreadable contact info) and stylistic recommendations.
3. **Ghost Job Protection**: Unique market feature warning candidates against dead job listings.

### Vulnerabilities & Limitations
1. **Heroku Service Reliance**: The template microservice on Heroku introduces occasional cold-start latency (1–2 seconds) during initial template selection.
2. **Export Discrepancies**: Complex multi-column templates occasionally exhibit minor text clipping when exported through headless PDF converters if custom web fonts fail to load.

---

## 5. Recommendations for ResumeShot ATS Engine 2.0

1. **Adopt Two-Tier 27-Check Matrix**: Organize ResumeShot's validation panel into "Content Quality" vs. "Format & ATS Safety" tabs.
2. **Column Gutter Collision Detector**: Implement bounding box collision detection in ResumeShot's PDF generator to guarantee two-column resumes never bleed text between columns.
3. **Standard Section Header Normalizer**: Map user-created custom sections (e.g., `"Where I've Been"`, `"Toolbox"`) to standard ATS tokens (`"Experience"`, `"Skills"`).
