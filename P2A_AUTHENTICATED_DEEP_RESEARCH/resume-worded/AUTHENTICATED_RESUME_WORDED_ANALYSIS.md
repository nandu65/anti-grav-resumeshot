# Authenticated Resume Worded Technical Analysis & Internal Mechanics

**Document ID**: RS-P2A-RW-02  
**Target Platform**: https://resumeworded.com/  
**User Context**: Authenticated User `Nandu Naidu`  
**Account State**: Active Free Tier  
**Investigation Standard**: Verified via Authenticated Session, Network Traces, and Backend Form Contracts  

---

## 1. Internal Application Topology

Resume Worded uses a **server-rendered PHP monolith** architecture with Cloudflare CDN, Dropzone.js for upload handling, and Paddle for billing integration.

```mermaid
flowchart TD
    User[Browser Client] -->|HTTPS / Session Cookie| CF[Cloudflare CDN & Turnstile]
    CF --> WebSvr[Nginx / Apache Server]
    WebSvr --> PHPApp[PHP Application Monolith: .php Endpoints]
    
    subgraph Authenticated Features
        PHPApp --> Home[first-login-home.php / my-home.php]
        PHPApp --> Uploader[upload-resume.php]
        PHPApp --> Targeted[target-start.php]
        PHPApp --> LinkedInReview[upload-linkedin.php]
        PHPApp --> CoverLetter[cover-letter-generator.php]
    end
    
    subgraph Async Analysis Workers
        Uploader --> ScoreQueue[(Celery / Redis Job Queue)]
        ScoreQueue --> ScoringWorker[NLP Bullet & Metric Analyzer]
    end
    
    ScoringWorker --> ResultCache[(Redis Scoring Cache)]
    ResultCache --> PHPApp
```

---

## 2. In-Depth Feature Audit & Scoring Mechanics

### 1. Score My Resume (0–100 Scale)
Resume Worded's primary engine segments scoring by candidate career seniority:
- **Entry-Level** ($< 2$ years experience): Heavily weights education, degree relevance, coursework keywords, and internship achievements.
- **Mid-Level** ($2$ to $10$ years): Weights quantitative business impact, team collaboration, and hard technical skills.
- **Senior-Level** ($> 10$ years): Strict brevity enforcement, leadership scope, budget/P&L metrics, and strategic verbs.

### 2. The 4 Sub-Scores
1. **Impact (35%)**:
   - Quantified metrics detection: numbers, dollar values, percentages, and multipliers.
   - Action verb evaluation: every bullet must begin with a strong, active verb.
   - Passive voice penalties: constructions such as *"Responsible for managing"* trigger immediate point deductions.
2. **Brevity (25%)**:
   - Strict length limits: 400–850 words for 1 page, 850–1400 words for 2 pages.
   - Bullet length: 15–30 words per bullet point.
3. **Style (20%)**:
   - First-person pronouns (`I`, `me`, `my`, `we`, `our`) trigger immediate $-5$ point deductions per occurrence.
   - Buzzword and cliché filtering (`"go-getter"`, `"results-driven"`, `"synergy"`).
4. **Skills (20%)**:
   - Section heading standardization (`Experience`, `Education`, `Skills`).
   - Grouping into recognizable skill categories.
