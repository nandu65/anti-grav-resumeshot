# ResumeShot ATS Engine 2.0 — Recommended Implementation Plan (P2B Roadmap)

**Document ID**: RS-P2A-PLAN-01  
**Project**: ResumeShot.in ATS Engine 2.0  
**Phase**: Pre-Implementation Roadmap (P2B Execution Plan)  
**Author**: Lead Software Architect, QA Lead  
**Classification**: Engineering Roadmap & Milestones  

---

## 1. Executive Implementation Strategy

Building upon the deep reverse engineering of Jobscan, Resume Worded, Rezi, Teal, Enhancv, and the open-source benchmarks (Resume-Matcher, Reactive-Resume), implementation of ResumeShot ATS Engine 2.0 will follow a staged, phased rollout.

> [!IMPORTANT]
> In accordance with project instructions, **no source code modifications will be executed during P2A**. This implementation plan outlines the exact sequence for P2B execution once P2A deliverables are approved.

---

## 2. Phased Rollout Schedule (Stages 1 through 5)

```
┌─────────────────────────────────────────────────────────────┐
│                 P2B IMPLEMENTATION STAGES                   │
├─────────┬───────────────────────────────┬───────────────────┤
│ STAGE   │ MILESTONE OBJECTIVE           │ TARGET DURATION   │
├─────────┼───────────────────────────────┼───────────────────┤
│ Stage 1 │ Core Deterministic 5-Pillar   │ 2 Days            │
│         │ Scoring Engine                │                   │
├─────────┼───────────────────────────────┼───────────────────┤
│ Stage 2 │ Document Diagnostics & Pre-   │ 1.5 Days          │
│         │ Flight Safety Suite           │                   │
├─────────┼───────────────────────────────┼───────────────────┤
│ Stage 3 │ Bullet Point Quality & NLP    │ 1.5 Days          │
│         │ Heuristics Engine             │                   │
├─────────┼───────────────────────────────┼───────────────────┤
│ Stage 4 │ Resume Builder & Page-Fit     │ 2 Days            │
│         │ Visual Boundary Overhaul      │                   │
├─────────┼───────────────────────────────┼───────────────────┤
│ Stage 5 │ Comprehensive Automated Test  │ 1 Day             │
│         │ Suite & Regression Hardening  │                   │
└─────────┴───────────────────────────────┴───────────────────┘
```

---

## 3. Detailed Stage Breakdown

### Stage 1: Core Deterministic 5-Pillar Scoring Engine
- **Objectives**:
  - Build `src/lib/ats-engine-v2/` module structure.
  - Implement bounded regex tokenization (`(?<![\w\.\+#])term(?![\w\.\+#])`).
  - Implement Canonical Alias Mapping dictionary (supporting 500+ common tech, finance, and marketing skills).
  - Implement Title Positional Weighting ($1.0$ Headline, $0.75$ Summary, $0.50$ Body).
  - Implement Temporal Recency Decay curve.
  - Implement Keyword Saturation Limiter (capping term frequency credit at 3 occurrences).

### Stage 2: Document Diagnostics & Pre-Flight Safety Suite
- **Objectives**:
  - Create pre-flight validation pipeline before scoring triggers.
  - Implement Character Layer Count check (flagging scanned/empty image PDFs).
  - Implement Font Encoding Corruption detector (`\(cid:\d+\)` regex).
  - Implement Multi-Column Gutter collision detector.
  - Implement Standard Section Normalizer (mapping custom section titles to standard ATS buckets).

### Stage 3: Bullet Point Quality & NLP Heuristics Engine
- **Objectives**:
  - Build Tripartite Bullet Point Parser (`Verb + Context + Metric`).
  - Integrate Metric Regex supporting currencies (`$`, `€`, `£`, `₹`), percentages (`%`), multipliers (`2x`), and scale quantities (`users`, `requests`).
  - Implement First-Person Pronoun Linter (`I`, `me`, `my`, `we`, `our`).
  - Implement Weak Verb Linter with suggested strong verb replacements.
  - Calculate Flesch-Kincaid Readability score for summaries and descriptions.

### Stage 4: Resume Builder UI & Real-Time Page-Fit Overhaul
- **Objectives**:
  - Resolve User-Reported Bug: Fix custom sections and headings not rendering properly or missing from preview.
  - Resolve User-Reported Bug: Fix heading spacing (Skills heading starting immediately without a gap). Add standard CSS variable `--section-gap: 16px` across all templates.
  - Resolve User-Reported Bug: Implement real-time **Green/Red Page Boundary Overflow Guideline** in the preview canvas.
  - Resolve User-Reported Bug: Fix multi-page printing background defect (greyish paper print). Enforce strict `#ffffff` print background and `break-after: page; max-height: 297mm;` across all templates.
  - Apply changes uniformly across all resume templates (`Modern`, `Minimal`, `Classic`, `Executive`, `Technical`).

### Stage 5: Automated Testing & Verification
- **Objectives**:
  - Develop automated Playwright test suite verifying:
    1. Synthetic resumes scored consistently with expected deterministic marks.
    2. Boundary regexes reject false substring matches (`C` vs `CSS`).
    3. Custom sections appear in both preview canvas and PDF export.
    4. Print CSS preview renders with pure white pages without greyish banding.
    5. Green/Red indicator triggers accurately when text passes $1122\text{px}$ page boundary.

---

## 4. Acceptance Criteria & Definition of Done

1. **Scoring Accuracy**: 100% deterministic score output given identical input text.
2. **False Positive Rate**: Zero substring collisions on single-letter/short acronyms (`C`, `R`, `Go`, `AI`, `ML`).
3. **Template Parity**: All 5 resume templates render custom sections and correct section gaps identically.
4. **Export Fidelity**: 100% match between what the candidate sees in the multi-page preview and the exported PDF document.
5. **No Regressions**: Full compatibility with existing Supabase auth, user subscriptions, and existing saved resumes.
