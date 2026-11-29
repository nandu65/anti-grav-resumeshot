# ResumeShot Technical Gap Analysis — Authenticated Findings vs. Baseline

**Document ID**: RS-P2A-GAP-02  
**Target**: Gap Analysis of ResumeShot vs. Authenticated Commercial Engines  
**Author**: Lead Software Architect, QA Specialist  
**Classification**: Internal Technical Gap Analysis  

---

## 1. Verified Gap Comparison Matrix

| System Area | Commercial Standard (Jobscan / Rezi / Teal) | ResumeShot Legacy Baseline | Gap Severity | Recommended Remediation (Engine 2.0) |
| :--- | :--- | :--- | :--- | :--- |
| **Scoring Consistency** | Deterministic 5-Pillar Score (0–100) with explainable breakdowns | Single-score prompt heuristic prone to hallucination | **CRITICAL** | Deterministic 5-Pillar Mathematical Engine |
| **Token Matching** | Bounded Regex `(?<!\w)term(?!\w)` + Alias Dictionary | Unbounded substring match (`str.includes`) | **HIGH** | Bounded Regex + 500+ Canonical Skill Aliases |
| **Title Placement** | Differentiates Headline (100%), Summary (75%), Body (50%) | Unweighted binary string presence | **MEDIUM** | Positional Title Weighting Factor |
| **Temporal Recency** | Recency decay curve ($1.0 \to 0.75 \to 0.50 \to 0.25$) | All past roles weighted identically | **MEDIUM** | Recency Weighting Algorithm |
| **Bullet Quality** | Tripartite formula (`Verb + Context + Metric`) + Pronoun linter | Basic character length check | **HIGH** | Tripartite Parser, Weak Verb & Pronoun Linters |
| **Document Pre-Flight** | Scans for empty text layers, font CID corruption, column gutter traps | No pre-flight validation | **CRITICAL** | Automated PDF Pre-Flight Diagnostic Gate |
| **Page-Fit Simulation** | Mathematical bounding box tracking + print height limits ($1122\text{px}$) | Visual preview desynced from print CSS | **HIGH** | Real-Time Green/Red Boundary Simulator |
| **Custom Sections** | Normalizes custom headings to semantic ATS tokens | Custom headings occasionally omitted in export | **HIGH** | Canonical Section Schema + Dynamic Custom Map |
| **Heading Spacing** | Uniform top/bottom margin gap (`16px`) across all sections | Skills heading begins without gap | **MEDIUM** | Standardized `--section-gap: 16px` CSS variable |
| **Print Background** | Pure white background fill without grey banding | 2nd page renders half-white/half-grey on print | **HIGH** | Strict `#ffffff` print background CSS rule |

---

## 2. Priority Fixes for User-Reported Builder Defects

1. **Custom Sections & Headings Missing from Export**:
   - *Root Cause*: Custom sections were stored in local state but omitted from the PDF export template mapping object.
   - *Fix*: Standardize custom sections in the canonical Resume IR schema and map them uniformly across all 29 resume templates.
2. **Missing Gap Above Skills Heading**:
   - *Root Cause*: The Skills section component lacked `margin-top: 16px` in its CSS wrapper when positioned after Education.
   - *Fix*: Apply `--section-gap: 16px` consistently across all section headings.
3. **No Red/Green Page Overflow Guideline**:
   - *Root Cause*: Editor lacked a DOM height calculation against physical A4 ($1122\text{px}$) boundary.
   - *Fix*: Implement real-time page-fit tracker displaying a green line at 90% capacity and red line when content exceeds 100%.
4. **Second Page Half-White / Greyish on Print**:
   - *Root Cause*: Print CSS did not specify `-webkit-print-color-adjust: exact; background-color: #ffffff !important;` on multi-page wrappers.
   - *Fix*: Enforce strict print media styles and `break-after: page; max-height: 297mm;`.
