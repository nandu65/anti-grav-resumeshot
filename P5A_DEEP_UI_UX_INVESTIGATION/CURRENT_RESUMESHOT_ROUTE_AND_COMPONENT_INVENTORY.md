# Current ResumeShot Route & Component Inventory

Source: `src/App.tsx` (176 lines) and `artifacts/route_audit_1440.json` (14 live-audited routes).

## Public & Auth-Gated Routes
- **Public Marketing & Auth:** `/` (`Index`), `/pricing` (`Pricing`), `/auth` (`Auth`), `/reset-password` (`ResetPassword`), `/terms`, `/privacy`, `/refund`, `/share/:token` (`SharePage`).
- **Protected Routes (`ProtectedRoute` -> redirects to `/auth` unauthenticated):** `/dashboard` (`Dashboard`), `/history` (`HistoryPage`), `/notifications` (`Notifications`), `/results/:id` (`Results`), `/applications` (`Applications`).
- **Builder & Alias Routes (13 aliases):** `/builder`, `/tools/resume-builder`, `/resume-builder`, `/resume`, etc. -> `ResumeBuilder` (unauthenticated local mode supported).
- **Standalone Tools:** `/tools/cover-letter`, `/tools/company-brief`, `/tools/career-intelligence`, `/tools/skill-gap`, `/tools/keyword-density`, `/tools/diff`, `/tools/ats-compare`, `/tools/recruiter-view`, `/admin`.

## UI Component Inventory (`src/components/ui/`)
49 Radix/shadcn primitives (`button`, `dialog`, `sheet`, `drawer`, `tabs`, `table`, `command`, `popover`, `select`, `badge`, `card`, etc.) + `GlobalCursorSpotlight`, `Navbar`, `IntelligentAssistantPanel`.
