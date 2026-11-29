# Remaining Issues & Future Roadmap: ResumeShot.in

**Document Version:** 1.0.0  
**Date:** November 29, 2026  

---

## 1. Resolved in P0 & P1 Implementation
- **SEC-01**: Public leads table read vulnerability eliminated.
- **SEC-02**: Admin authorization migrated to dynamic DB role verification (`user_roles`).
- **SEC-03**: Login attempts table bounded and protected with 30-day automated cleanup.
- **ATS-01**: Scoring engine unified across landing page, dashboard, and tailoring functions.
- **EXP-01**: PDF export fortified with vector print fallback and selectable text.
- **BLD-01**: Custom sections enabled across all 29 resume templates.
- **BLD-02**: Page 2 background height bug resolved (no more half-empty / greyish pages).
- **BLD-03**: Section spacing and heading top margins calibrated with proper gaps.
- **BLD-04**: Add / Remove bullet point controls enabled in context menu.
- **A11Y-01**: Radix DialogTitle/Description accessibility warnings resolved.
- **NET-01**: Job URL import network timeout and bot defense feedback implemented.

---

## 2. Low-Priority Observations & Recommended Enhancements (P2 / P3)

1. **Browserslist Database Update (P2)**:
   - Build warning: `browsers data (caniuse-lite) is 17 months old`.
   - Recommendation: Run `npx update-browserslist-db@latest` during regular package updates.

2. **Headless Chrome Microservice Isolation (P2)**:
   - When deploying to platforms without Chromium binaries, `/api/export-pdf` routes gracefully to vector print export. Hosting a dedicated Puppeteer microservice on AWS Lambda / Fly.io is recommended for headless batch export at high enterprise volume.

3. **Multi-language Resume Parsing (P3)**:
   - For non-English resumes (Japanese, Arabic, German), integrate localized stop-word dictionaries into `atsScore.ts`.
