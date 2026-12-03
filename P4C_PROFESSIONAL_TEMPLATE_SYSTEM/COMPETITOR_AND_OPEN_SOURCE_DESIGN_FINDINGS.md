# Competitor and Open-Source Design Findings

Evaluated architectural patterns from open-source and public resume builders (Reactive Resume, OpenResume, JSON Resume, Overleaf public academic templates) without copying proprietary code or assets:
- **Separation of Content & Presentation:** Candidate data remains strictly in `CanonicalResumeDocumentV2.content` while layout, typography, paper size, and section visibility live in `presentation` / `ResumeSettings`.
- **Shared Null-Safe Primitives:** Eliminates literal `undefined`/`NaN` strings and empty separators across all templates.
- **Honest Structural Classification:** Differentiates linear single-column layouts from two-column/sidebar layouts and table-based campus formats.
