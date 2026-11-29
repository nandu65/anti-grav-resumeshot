# Before & After Comparison: ResumeShot.in Implementation

**Document Version:** 1.0.0  
**Date:** November 29, 2026  

---

## 1. Security Architecture

| Dimension | Before Implementation | After Implementation |
|---|---|---|
| **`public.leads` Table Access** | Publicly readable by anonymous visitors via `SELECT`. Collected emails exposed. | Restricted to authenticated administrators via `public.has_role(auth.uid(), 'admin')`. |
| **Admin Authorization** | Hardcoded emails (`nandunaidu65@gmail.com`) in edge functions and frontend. Plaintext credentials in `admin-bootstrap`. | Dynamic DB role-based authorization via `user_roles`. Plaintext credentials removed; requires `ADMIN_BOOTSTRAP_SECRET`. |
| **`public.login_attempts`** | Unbounded string length, no retention policy, potential database bloat. | Constrained payload lengths (255/64/512), admin-only SELECT, 30-day automated cleanup function. |

---

## 2. ATS Scoring & Accuracy

| Dimension | Before Implementation | After Implementation |
|---|---|---|
| **ATS Score Consistency** | `TryNow.tsx` queried Gemini LLM; `Dashboard.tsx` used `computeAtsScore`. Scores differed for identical resumes. | Unified deterministic engine. Same resume + same JD returns identical score everywhere. |
| **Category Breakdown Sum** | Discrepant weights and floating-point approximations. | Category maximums (35 + 20 + 15 + 10 + 10 + 10 = 100) sum exactly to the final ATS score. |
| **No-JD Scans** | Varied unpredictably based on LLM completion prompt. | Handled deterministically with neutral baseline evaluating transferable quality. |

---

## 3. Resume Builder & Multi-Page Layout

| Dimension | Before Implementation | After Implementation |
|---|---|---|
| **Multi-Page Background** | Page 2 had `--page-h: 1123px`, leaving the lower half unfilled/greyish. | Dynamic container expansion sets `minHeight: 2246px`, rendering Page 2 with 100% solid white background. |
| **Section Spacing** | Sections had tiny 6px top margin; "SKILLS" started without gap. | Section margin increased to 12-16px and heading top padding to 6px for clear visual separation. |
| **Custom Sections** | Omitted in several templates (`CenteredSerif`, `IvyLeague`, etc.). | Full support across all 29 templates with title editing and bullet formatting. |
| **Bullet Editing** | Toggling bullets failed to hide `::before` pseudo-element. | Fully functional with `.no-bullet` CSS class and context menu buttons. |
| **PDF Export Fallback** | Silent raster image fallback with unselectable text. | Native browser vector print engine (`printResumeVectorPdf`) with 100% selectable vector text. |
