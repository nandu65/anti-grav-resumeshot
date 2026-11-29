# ResumeShot ATS Engine 2.0 — Architecture & System Design Specification

**Document ID**: RS-P2A-ARCH-01  
**Project**: ResumeShot.in ATS Engine 2.0  
**Target Status**: Architectural Blueprint & Engineering Design  
**Author**: Lead Full-Stack Architect, NLP Researcher, Software Specialist  

---

## 1. System Architecture Overview

ResumeShot ATS Engine 2.0 is an enterprise-grade, deterministic resume evaluation and optimization engine designed to surpass commercial benchmarks (Jobscan, Rezi, Teal) while providing transparent, reproducible, and verifiable feedback.

### Macro Architecture Topology

```mermaid
flowchart TD
    Client[Next.js Client / Resume Builder] -->|REST / API Call| Gateway[ResumeShot Edge API Gateway]
    
    subgraph ATS Engine 2.0 Core Pipeline
        Gateway --> PreFlight[1. Document Diagnostic Pre-Flight]
        PreFlight --> Normalizer[2. Resume Normalizer & IR Generator]
        
        Normalizer --> ScoringHub{3. Deterministic 5-Pillar Scoring Hub}
        
        ScoringHub --> P1[Pillar 1: Searchability & Title Matcher]
        ScoringHub --> P2[Pillar 2: Bounded Skills & N-Gram Matcher]
        ScoringHub --> P3[Pillar 3: Recruiter Tips & Brevity Analyzer]
        ScoringHub --> P4[Pillar 4: Tripartite Bullet Quality Engine]
        ScoringHub --> P5[Pillar 5: Layout, Format & Gutter Verifier]
        
        P1 & P2 & P3 & P4 & P5 --> Synthesizer[4. Composite Score Synthesizer]
        Synthesizer --> RecommendationEngine[5. Actionable Feedback & Rewrite Engine]
    end
    
    RecommendationEngine --> Storage[(Supabase DB & Scan History)]
    RecommendationEngine --> Client
    
    subgraph Real-Time Page-Fit Engine (Client Side)
        PageSimulator[Bounding-Box Page-Fit Simulator]
        VisualGuide[Red/Green Overflow Boundary Indicator]
        CustomSectionNorm[Custom Section & Heading Normalizer]
    end
    
    Client -.-> PageSimulator & VisualGuide & CustomSectionNorm
```

---

## 2. Mathematical Scoring Model (The 5-Pillar Deterministic Framework)

The overall **ResumeShot ATS Score** $S_{\text{ATS}} \in [0, 100]$ is computed using a weighted composite formula with hard formatting penalties:

$$S_{\text{ATS}} = \max\left(0, \; \min\left(100, \; \sum_{k=1}^{5} w_k \cdot P_k - \Delta_{\text{penalties}}\right)\right)$$

### Pillar Weight Distribution

| Pillar | Symbol | Default Weight ($w_k$) | Primary Factors Evaluated |
| :--- | :--- | :--- | :--- |
| **Searchability & Title** | $P_1$ | **0.25** | Title Position Score ($1.0$ Headline, $0.75$ Summary, $0.50$ Body), Contact completeness (Email, Phone, Location, LinkedIn). |
| **Hard & Soft Skills** | $P_2$ | **0.30** | Bounded keyword matching, skill frequency saturation capping ($N \le 3$), recency weighting ($1.0 \to 0.25$). |
| **Recruiter Tips & Brevity** | $P_3$ | **0.15** | Document word count (400–850 words optimal), bullet count per role (3–6 bullets), summary presence. |
| **Bullet Quality & Impact** | $P_4$ | **0.20** | Tripartite formula compliance (Verb + Context + Metric), active voice, weak verb absence, pronoun absence. |
| **Formatting & Diagnostics** | $P_5$ | **0.10** | PDF text layer integrity, no CID font corruption, single-column reading order, margin safety ($\ge 0.5"$). |

### Penalty Model ($\Delta_{\text{penalties}}$)
- $\Delta_{\text{empty\_layer}} = 50$: Applied if PDF has no extractable text layer (scanned document).
- $\Delta_{\text{cid\_corrupt}} = 35$: Applied if more than 5% of text contains unmapped font glyphs (`(cid:xxx)`).
- $\Delta_{\text{stuffing}} = 20$: Applied if any single keyword exceeds 5% of total document word count.
- $\Delta_{\text{pronoun}} = 5$: Applied per detected first-person pronoun (`I`, `me`, `my`, `we`).

---

## 3. Subsystem Specifications

### Subsystem 1: Document Pre-Flight Diagnostic Checker
Before scoring begins, the document passes through a diagnostic gate:
1. **Character Count Check**: Total extracted ASCII/UTF-8 characters must exceed 100.
2. **Font Encoding Check**: Scans for pattern `r'\(cid:\d+\)'`. If found, alerts candidate: *"Font encoding corrupted. Your PDF uses unmapped vector fonts that ATS systems cannot read."*
3. **Column Gutter Check**: If multi-column layout is detected, verifies that the horizontal gap between column text bounding boxes is at least $24\text{px}$.

### Subsystem 2: Bounded Skill Tokenizer & Alias Matrix
Eliminates naive substring false positives using negative word lookarounds:
```regex
(?<![\w\.\+#])TERM(?![\w\.\+#])
```
*Example*:
- Matching `"C"` will match `"C programming"`, `"Knowledge of C,"`, but will **NOT** match `"CSS"` or `"C++"` or `"Objective-C"`.
- Matching `"Go"` will match `"Go developer"`, but will **NOT** match `"Google"` or `"Good"`.

#### Alias Mapping Matrix
Maintains canonical skill mappings:
```json
{
  "react": ["react", "react.js", "reactjs"],
  "node.js": ["node", "nodejs", "node.js"],
  "postgresql": ["postgres", "postgresql", "psql"],
  "aws": ["amazon web services", "aws"],
  "docker": ["docker", "containerization", "dockerfile"]
}
```

### Subsystem 3: Tripartite Bullet Point Parser
Analyzes every bullet point using a tripartite syntax validator:
```
[Active Action Verb] + [Task / Context / Tool] + [Measurable Metric / Outcome]
```
- **Metric Regex**:
  ```regex
  (\$\d+(?:,\d+)*(?:\.\d+)?|\b\d+(?:\.\d+)?%|\b\d+x\b|\b\d+\s*(?:users|clients|teams|projects|engineers|requests/sec)\b)
  ```
- **Weak Verb Linter**: Detects and flags weak introductory phrases (`"Responsible for"`, `"Worked on"`, `"Assisted with"`).
- **First-Person Pronoun Linter**: Flags `\b(I|me|my|we|our|myself)\b`.

### Subsystem 4: Real-Time Page-Fit Simulator & Boundary Indicator
Addresses the user-reported issue where content crossed over to Page 2 unexpectedly and printed with greyish artifacts:
1. **Mathematical DOM Height Tracker**:
   - Standard A4 page height at $96\text{DPI} = 1122.5\text{px}$ ($297\text{mm}$).
   - Standard US Letter height at $96\text{DPI} = 1056\text{px}$ ($11\text{in}$).
2. **Visual Boundary Guideline**:
   - When total rendered resume height reaches $90\%$ of page capacity ($1010\text{px}$), display a **Green Boundary Indicator** showing safe single-page fit.
   - When content exceeds $100\%$ ($1122\text{px}$), the indicator turns **Red**, displaying: *"Content is overflowing to Page 2 by 45px. Reduce paragraph spacing or bullet length to fit on 1 page."*
3. **Print CSS Fix**:
   ```css
   @media print {
     .resume-page {
       height: 297mm;
       max-height: 297mm;
       page-break-after: always;
       break-after: page;
       background-color: #ffffff !important;
       -webkit-print-color-adjust: exact;
       print-color-adjust: exact;
     }
     .resume-page:last-child {
       page-break-after: avoid;
       break-after: avoid;
     }
   }
   ```
   *Guarantees*: Eliminates the half-white/half-grey printing defect by enforcing pure white background fills and strict page bounding heights.

### Subsystem 5: Custom Section & Heading Normalizer
Ensures custom headings (e.g., `"DISCLOSURE"`, `"DECLARATION"`, `"PUBLICATIONS"`, `"PATENTS"`) are correctly added to the resume data schema:
1. Renders custom sections with identical typography, border lines, and margin spacing as native sections (`Education`, `Skills`).
2. Ensures heading margin top starts with proper gap (addressing the user's issue where the Skills heading started immediately without a gap):
   ```css
   .resume-section-heading {
     margin-top: var(--section-gap, 16px);
     margin-bottom: 8px;
     padding-bottom: 4px;
     border-bottom: 1px solid var(--border-color, #e5e7eb);
   }
   ```
3. Maps custom headings to recognized semantic categories in the ATS parser so enterprise systems parse them without discarding content.

---

## 4. Scalability, Performance & Security

1. **Deterministic Execution**: Scoring computation executes in $< 250\text{ms}$ on Edge Runtime / Node.js.
2. **Zero Hallucination**: Does not use generative AI for core mathematical scoring; only uses LLMs for optional rewrite suggestions.
3. **Strict Sandboxing**: Uploaded PDF/DOCX binaries are processed in isolated worker sandboxes with 10-second execution deadlines and 256MB memory limits.
