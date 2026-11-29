# Application Architecture & System Blueprint

## Executive Overview
**Project**: ResumeShot.in (`resumetailor1-main`)  
**Type**: Enterprise AI-Powered ATS Optimization & Resume Engineering Platform  
**Target Domain**: Automated resume tailoring, ATS keyword scoring, multi-template publishing, and job application tracking.

---

## 1. High-Level Architecture Diagram

```mermaid
flowchart TD
    subgraph Client["Frontend Architecture (Vite + React 18 + TS)"]
        SPA["React 18 SPA (React Router v6)"]
        Tailwind["Tailwind CSS + Radix UI + Lucide"]
        Query["TanStack React Query v5"]
        ClientParsers["Local Parsers & Text Extractor (PDF.js / Mammoth)"]
        ClientScorer["Browser Deterministic ATS Scorer (atsScore.ts)"]
        ClientExporters["Local Exporters (html2canvas, jsPDF, docx)"]
    end

    subgraph CDN["Static Hosting & Serverless"]
        Vercel["Vercel Edge / Static CDN"]
        ServerlessPDF["Serverless API (/api/export-pdf.ts)<br/>Puppeteer Core + Sparticuz Chromium"]
    end

    subgraph Supabase["Backend Architecture (Supabase PaaS)"]
        Auth["Supabase Auth (JWT + Session)"]
        Postgres[("PostgreSQL 14.5 + RLS")]
        RPC["PL/pgSQL Functions<br/>(consume_scan, handle_new_user, apply_referral)"]
        Edge["Deno Edge Functions (19 Functions)"]
    end

    subgraph External["External Services & AI Gateways"]
        GoogleGemini["Google Generative Language API<br/>(gemini-2.5-flash / gemini-1.5-flash)"]
        LovableGateway["Lovable AI Gateway<br/>(Fallback LLM Router)"]
        Razorpay["Razorpay Gateway<br/>(Orders, Subscriptions, Webhooks)"]
        LogoDev["Logo.dev API<br/>(Company Branding / Logos)"]
    end

    SPA -->|Serves Static Chunks| Vercel
    SPA -->|Vector PDF Export POST| ServerlessPDF
    SPA -->|Auth & Database Queries| Auth
    SPA -->|Direct RLS Data Queries| Postgres
    SPA -->|Invoke Specialized Operations| Edge

    Edge -->|Consume Scan / Gatekeeping| RPC
    Edge -->|Store AI Logs & Results| Postgres
    Edge -->|Primary LLM Generation| GoogleGemini
    Edge -->|Fallback LLM Generation| LovableGateway
    Edge -->|Payment Lifecycle & Verification| Razorpay
    ClientParsers -->|Branding Assets| LogoDev
```

---

## 2. Frontend Architecture
* **Core Framework**: React 18.3.1 with TypeScript 5.8.3, bundled via Vite 5.4.19 and `@vitejs/plugin-react-swc`.
* **Routing**: `react-router-dom` v6.30.1 with code-splitting via `React.lazy()` and `Suspense`. Includes idle prefetching for heavy modules (`ResumeBuilder.tsx`, `resumeTemplates.tsx`).
* **Styling & UI Primitives**: 
  * Tailwind CSS 3.4.17 with `@tailwindcss/typography` and custom emerald/dark theme design system.
  * Radix UI primitive collection (`@radix-ui/react-*`): Dialog, Dropdown, Accordion, Tooltip, Slider, Context Menu, Popover.
  * Component library: `shadcn/ui` pattern with `class-variance-authority` and `tailwind-merge`.
  * Visual feedback: `sonner` and `toaster` notifications, custom cursor spotlight, animated counters, confetti.
* **State Management**:
  * Server State: `@tanstack/react-query` v5.83.0 with query invalidation.
  * Local & UI State: React Hooks (`useState`, `useReducer`, `useMemo`, `useCallback`, `useRef`).
  * Undo / Redo: Custom history state stack (`useUndoRedo.ts`) with up to 50 snapshots.
  * Offline & Draft Recovery: `localStorage` persistence for active resume editing (`rs_resume_v1`), dashboard drafts (`dashboard:draft`), and theme mode.

---

## 3. Backend & Edge Functions Architecture
The backend is built entirely on Supabase PaaS (PostgreSQL + Deno Edge Functions).

### Serverless & Edge API Routes
| Function Directory | Runtime | Responsibility | Auth Required |
| :--- | :--- | :--- | :---: |
| `/api/export-pdf.ts` | Vercel Node.js / Puppeteer | Headless Chrome vector PDF generator using `@sparticuz/chromium` | Public / Token |
| `supabase/functions/ats-score/` | Deno Edge | Strict, deterministic ATS scoring via Google Gemini 2.5 Flash | Optional |
| `supabase/functions/analyze-resume/` | Deno Edge | Full resume vs JD tailoring, improved bullets, keyword density | **Yes** (Consumes Scan) |
| `supabase/functions/generate-resume/` | Deno Edge | Complete resume generation from profile data with strict anti-hallucination | **Yes** |
| `supabase/functions/parse-resume/` | Deno Edge | Unstructured text extraction to JSON Resume schema | **Yes** |
| `supabase/functions/generate-cover-letter/` | Deno Edge | Tailored professional cover letter generation | **Yes** |
| `supabase/functions/company-brief/` | Deno Edge | AI company intelligence, cultural insights, interview talking points | **Yes** |
| `supabase/functions/skill-gap/` | Deno Edge | Missing skill prioritization and educational course recommendations | **Yes** |
| `supabase/functions/jd-from-url/` | Deno Edge | Job description scraping from LinkedIn, Indeed, Glassdoor URLs | **Yes** |
| `supabase/functions/razorpay-create-order/` | Deno Edge | One-time payment order generation with coupon & custom offer logic | Optional |
| `supabase/functions/razorpay-create-subscription/` | Deno Edge | Recurring subscription setup on Razorpay | **Yes** |
| `supabase/functions/razorpay-verify-payment/` | Deno Edge | Timing-safe HMAC-SHA256 signature verification | **Yes** |
| `supabase/functions/razorpay-webhook/` | Deno Edge | Webhook handler for subscription activations, charges, and cancellations | Razorpay Secret |
| `supabase/functions/razorpay-cancel-subscription/` | Deno Edge | Instant subscription termination via Razorpay API | **Yes** |
| `supabase/functions/razorpay-change-plan/` | Deno Edge | Upgrade/downgrade subscription tier | **Yes** |
| `supabase/functions/admin-list-users/` | Deno Edge | Aggregated user analytics, AI token ledger, financial metrics | **Admin Only** |
| `supabase/functions/admin-update-plan/` | Deno Edge | Manual plan modification and quota override | **Admin Only** |
| `supabase/functions/admin-user-actions/` | Deno Edge | Account ban, unban, reset scans, delete user | **Admin Only** |
| `supabase/functions/admin-send-message/` | Deno Edge | Direct notifications and broadcasts to users | **Admin Only** |
| `supabase/functions/admin-financial-ops/` | Deno Edge | Coupon management, custom pricing offers, refund logging | **Admin Only** |
| `supabase/functions/admin-growth-ops/` | Deno Edge | Conversion funnel metrics, A/B test splits, acquisition analytics | **Admin Only** |
| `supabase/functions/admin-bootstrap/` | Deno Edge | Database role initialization and default plans seeding | **Admin Only** |
| `supabase/functions/share-view/` | Deno Edge | View counter increment for shared ATS score public pages | Public |

---

## 4. Database Schema & Relational Map

```mermaid
erDiagram
    auth_users ||--o{ profiles : "1:1 profile"
    auth_users ||--o{ user_roles : "has roles"
    auth_users ||--o{ optimizations : "creates"
    auth_users ||--o{ resume_drafts : "persists"
    auth_users ||--o{ resume_versions : "versions"
    auth_users ||--o{ job_applications : "tracks"
    auth_users ||--o{ payments : "purchases"
    auth_users ||--o{ ai_usage_logs : "records"
    auth_users ||--o{ user_notifications : "receives"
    
    optimizations ||--o{ resume_score_shares : "shares score"
    job_applications ||--o{ application_events : "timeline events"
    coupons ||--o{ coupon_redemptions : "tracks uses"
    broadcasts ||--o{ broadcast_recipients : "notifies"

    profiles {
        uuid id PK
        uuid user_id FK
        text email
        text plan
        int scans_used_month
        text subscription_status
        timestamptz current_period_end
    }

    optimizations {
        uuid id PK
        uuid user_id FK
        text title
        text company
        text role
        int ats_score
        int recruiter_score
        jsonb score_breakdown
        jsonb keyword_density
        jsonb improved_bullets
        text cover_letter
    }

    job_applications {
        uuid id PK
        uuid user_id FK
        text company_name
        text job_title
        text status
        int ats_score
        date application_date
    }
```

---

## 5. Architectural Weaknesses & Vulnerabilities Identified

1. **Dual Scorer Inconsistency**:
   - `supabase/functions/analyze-resume/index.ts` uses local algorithmic code (`computeAtsScore`).
   - `supabase/functions/ats-score/index.ts` calls Google Gemini with a prompt-based rubric.
   - Result: Users get disparate scores between the landing page scanner and the dashboard deep optimizer.
2. **Hardcoded Admin Email**:
   - Direct hardcoded string `nandunaidu656565@gmail.com` in `Admin.tsx` and 7 backend edge functions instead of using the `user_roles` table and `has_role()` database function.
3. **Overly Permissive RLS on Public Leads**:
   - Table `public.leads` policy allows `anon` role to `SELECT` all rows (`USING (true)`), exposing collected user emails.
4. **Vite Pre-Bundle Cache Contamination**:
   - Stale cache references to external `D:/` directory causing dev-server boot crashes unless launched with `--force`.
5. **PDF Export Divergence**:
   - In production Vercel environments, `/api/export-pdf` generates crisp, searchable vector PDFs.
   - In local preview without Vercel Node runtime, it falls back to `html2canvas` + `jsPDF`, which generates rasterized image-only PDFs that fail ATS text-extraction.
