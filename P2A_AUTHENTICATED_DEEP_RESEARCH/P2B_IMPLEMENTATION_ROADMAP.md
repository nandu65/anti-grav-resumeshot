# P2B Implementation Roadmap — Staged Execution Plan

**Document ID**: RS-P2A-ROADM-02  
**Project**: ResumeShot.in ATS Engine 2.0  
**Phase**: Pre-Implementation Roadmap (P2B Execution Plan)  
**Author**: Lead Software Architect, QA Lead  

---

## 1. Staged Execution Milestones

```
┌─────────────────────────────────────────────────────────────┐
│                 P2B IMPLEMENTATION STAGES                   │
├─────────┬───────────────────────────────┬───────────────────┤
│ STAGE   │ MILESTONE OBJECTIVE           │ TARGET DURATION   │
├─────────┼───────────────────────────────┼───────────────────┤
│ Stage 1 │ Deterministic 5-Pillar        │ 2 Days            │
│         │ Scoring Hub & Bounded Regex   │                   │
├─────────┼───────────────────────────────┼───────────────────┤
│ Stage 2 │ Document Pre-Flight Safety    │ 1.5 Days          │
│         │ & Font CID Corruption Filter  │                   │
├─────────┼───────────────────────────────┼───────────────────┤
│ Stage 3 │ Bullet Impact Engine &        │ 1.5 Days          │
│         │ Verb/Pronoun Linters          │                   │
├─────────┼───────────────────────────────┼───────────────────┤
│ Stage 4 │ Resume Builder Overhaul       │ 2 Days            │
│         │ (Page-Fit, Custom Sections,   │                   │
│         │ Print CSS & Gap Spacing)      │                   │
├─────────┼───────────────────────────────┼───────────────────┤
│ Stage 5 │ Automated Verification &      │ 1 Day             │
│         │ Regression Hardening          │                   │
└─────────┴───────────────────────────────┴───────────────────┘
```

---

## 2. Stage-by-Stage Task Breakdown

### Stage 1: Deterministic 5-Pillar Scoring Engine
- Create `src/lib/ats-engine-v2/` module.
- Implement bounded regex tokenization `(?<![\w\.\+#])term(?![\w\.\+#])`.
- Build canonical alias mapping dictionary (500+ tech, finance, marketing skills).
- Implement positional title weighting ($1.0$ Headline, $0.75$ Summary, $0.50$ Body).
- Implement temporal recency decay curve.
- Implement keyword saturation limiter ($N \le 3$).

### Stage 2: Document Pre-Flight Diagnostic Checker
- Validate text layer character count ($\ge 50$ chars).
- Scan for CID corruption pattern `\(cid:\d+\)`.
- Detect column gutter width ($\ge 24\text{px}$).
- Normalize custom section titles to semantic ATS tokens.

### Stage 3: Bullet Quality & NLP Linters
- Build tripartite bullet point parser (`Verb + Context + Metric`).
- Integrate metric regex for currencies, percentages, and multipliers.
- Implement first-person pronoun linter (`I`, `me`, `my`, `we`, `our`).
- Implement weak verb linter with suggested action verb replacements.
- Calculate Flesch-Kincaid readability grade.

### Stage 4: Resume Builder UI & Template Fixes
- Fix custom sections not rendering or missing from export.
- Standardize section gap spacing (`--section-gap: 16px`) across all sections, specifically adding the required gap above the Skills heading.
- Implement real-time **Green/Red Page Overflow Guideline** ($1122\text{px}$ A4 boundary).
- Resolve print CSS background banding (enforce `#ffffff` and `break-after: page; max-height: 297mm;`).
- Apply uniformly across all 29 templates.

### Stage 5: Automated Verification & Regression Testing
- Playwright tests verifying synthetic resume scoring.
- Regression tests verifying custom section rendering and export.
- Print media snapshot verification ensuring clean white pages.
