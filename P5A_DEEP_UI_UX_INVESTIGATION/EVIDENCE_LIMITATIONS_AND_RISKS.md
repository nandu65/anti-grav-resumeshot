# Evidence Limitations & Risks

1. **Auth-Gated Screens (Blocked):** `/dashboard`, `/applications`, `/history`, `/results/:id`, `/admin` redirected to `/auth` unauthenticated (`route_audit_1440.json`); not visually audited as authenticated sessions in P5A.
2. **Competitor Bot Gates (Tier E):** `tealhq.com` (`403`), `jobscan.co` (`403`), and `linear.app` (timeout) were not bypassed.
3. **Production Infrastructure Blockers (Carried Forward):** Live Supabase RLS, live PostgreSQL atomic quota RPC, live cloud `resume_versions` persistence, and live Gemini quota testing remain unresolved until staging credentials/DB are connected.
4. **Critical Security Risk Tracked:** `Navbar.tsx` `signOut()` does not purge `rs-current-resume*` / `rs-active-version-meta` from `localStorage`.
