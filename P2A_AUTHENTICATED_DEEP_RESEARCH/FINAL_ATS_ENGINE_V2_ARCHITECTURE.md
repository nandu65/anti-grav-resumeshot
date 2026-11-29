# Final ATS Engine 2.0 — Architecture & System Design Blueprint

**Document ID**: RS-P2A-ARCH-02  
**Project**: ResumeShot.in ATS Engine 2.0  
**Classification**: Final Architecture Blueprint  
**Author**: Lead Full-Stack Architect, NLP Researcher  

---

## 1. System Architecture Blueprint

ResumeShot ATS Engine 2.0 unifies the best verified capabilities from Jobscan (5-pillar breakdown, skill saturation limits), Resume Worded (bullet-by-bullet metric and verb linting), Rezi (tripartite formula, single-column pure ATS mode), and Teal (recency-weighted matching, decoupled microservices).

```mermaid
flowchart TD
    Client[Next.js Client / Resume Builder] -->|REST / API Call| Gateway[ResumeShot Edge API Gateway]
    
    subgraph Pre-Flight & Ingestion Layer
        Gateway --> PreFlight[1. Document Diagnostic Pre-Flight]
        PreFlight --> TextCheck[Character Count >= 50]
        PreFlight --> CIDCheck[Font CID Corruption Filter]
        PreFlight --> GutterCheck[Multi-Column Gutter Safety]
        PreFlight --> Normalizer[2. Resume Normalizer & IR Generator]
    end
    
    subgraph Deterministic Scoring Hub (5 Pillars)
        Normalizer --> P1[Pillar 1: Searchability & Title Matcher - 25%]
        Normalizer --> P2[Pillar 2: Bounded Skills & Recency Matcher - 30%]
        Normalizer --> P3[Pillar 3: Recruiter Tips & Brevity Analyzer - 15%]
        Normalizer --> P4[Pillar 4: Tripartite Bullet Quality Engine - 20%]
        Normalizer --> P5[Pillar 5: Layout & Format Safety - 10%]
    end
    
    P1 & P2 & P3 & P4 & P5 --> Synthesizer[3. Composite ATS Score Synthesizer]
    Synthesizer --> RecommendationEngine[4. Actionable Diagnostic Report]
    
    subgraph Real-Time Builder State Engine (Client-Side)
        PageSimulator[Real-Time A4/Letter Bounding Box Simulator]
        BoundaryGuide[Green / Red Visual Overflow Guide]
        HeadingNormalizer[Custom Section & Spacing Normalizer]
    end
    
    Client -.-> PageSimulator & BoundaryGuide & HeadingNormalizer
```

---

## 2. Core Mathematical Formulas

### 1. Composite ATS Score
$$S_{\text{ATS}} = \max\left(0, \; \min\left(100, \; \sum_{k=1}^{5} w_k \cdot P_k - \Delta_{\text{penalties}}\right)\right)$$

Where weights $w = [0.25, 0.30, 0.15, 0.20, 0.10]$ and:
- $\Delta_{\text{empty}} = 50$ (if PDF text layer is unreadable)
- $\Delta_{\text{cid}} = 35$ (if font encoding is corrupted)
- $\Delta_{\text{stuffing}} = 20$ (if any single keyword exceeds 5% of word count)
- $\Delta_{\text{pronoun}} = 5 \times N_{\text{pronouns}}$

### 2. Recency-Weighted Skill Score
$$\text{SkillScore} = \sum_{s \in \text{Matched}} \text{Importance}(s) \cdot \min(N_s, 3) \cdot \text{RecencyFactor}(s)$$

Where $\text{RecencyFactor}(s)$ is:
- $1.0$ (Current / most recent role)
- $0.75$ (Previous role within 3 years)
- $0.50$ (Role $> 3$ years ago)
- $0.25$ (Skills list only)
