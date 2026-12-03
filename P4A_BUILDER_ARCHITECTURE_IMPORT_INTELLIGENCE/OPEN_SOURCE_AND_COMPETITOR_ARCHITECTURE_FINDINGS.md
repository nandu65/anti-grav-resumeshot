# Open-Source & Competitor Architecture Findings (P4A)

- Reused P2A observations alongside publicly documented open-source patterns (JSON Resume schema separation, Reactive Resume stable UUIDs per item, OpenResume coordinate-based PDF line/column grouping).
- Kept ResumeShot's existing `ResumeData` projection (`canonicalV2ToLegacyResumeData`) so all 29 templates and DOCX/PDF/TXT/MD exporters continue working without copying external code or assets.
