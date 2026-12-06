# Dashboard & Tool Workspace Strategy

- **Auth-Gated Baseline:** `/dashboard` and `/applications` redirect to `/auth` when unauthenticated (`route_audit_1440.json`), so live authenticated dashboard rendering remains blocked without a Supabase session.
- **Unified Workspace Strategy (P5D):** Add an **Active Resume & Version Selector** across Dashboard, ATS Scanner, Skill Gap, Keyword Density, Tailoring, Cover Letter Studio, Company Brief, Career Intelligence, Diff, and Recruiter View reading a user-scoped `rs-active-version-meta` store (cleared on `signOut`).
- **ATS Dashboard:** Keep the 3 independent scores (`Job Compatibility`, `ATS Readiness`, `Recruiter Quality`) and simplify the 8-tab layout using an actionable Priority Summary + progressive disclosure.
