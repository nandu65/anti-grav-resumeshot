# Complete Feature Audit Matrix

This matrix classifies every discovered feature in ResumeShot across architecture layers, evaluating live working status, data persistence, validation, error handling, loading indicators, and mobile responsiveness.

---

## Classification Legend
* **Working**: Fully functional, well-tested, robust error handling, reliable data persistence.
* **Partially Working**: Functional in core happy-path, but contains UX quirks, edge-case bugs, or performance bottlenecks.
* **Broken**: Feature crashes, fails API contracts, or fails to render expected outputs.
* **Missing**: Feature advertised or expected by ATS industry standards, but not implemented in codebase.
* **Placeholder**: UI element exists with static mock data or dead callbacks.

---

## Feature Status Table

| # | Feature Name | Classification | Frontend Implementation | Backend / Edge Integration | Persistence | Mobile Responsive | Key Findings & Limitations |
| :-: | :--- | :---: | :--- | :--- | :---: | :---: | :--- |
| 1 | **ATS Score Analyzer (Free TryNow)** | **Working** | `src/components/TryNow.tsx` | `supabase/functions/ats-score/` | Local storage only | Yes | Uses Google Gemini Flash with temperature=0. Fast (~1.5s). Does not consume user scan quota. |
| 2 | **Deep Resume Tailoring (Dashboard)** | **Working** | `src/pages/Dashboard.tsx` | `supabase/functions/analyze-resume/` | Postgres `optimizations` | Yes | Atomically decrements `scans_used_month` via `consume_scan` RPC. Extracts keywords, calculates delta vs previous attempt. |
| 3 | **Deterministic ATS Engine** | **Partially Working** | `src/lib/atsScore.ts` | `supabase/functions/_shared/atsScore.ts` | Postgres `optimizations` | N/A | Deterministic 6-category breakdown (Keywords, Skills, Experience, Structure, Metrics, Readability). Discrepancy with `TryNow` Gemini score. |
| 4 | **Resume Builder (Creation & Edit)** | **Working** | `src/pages/tools/ResumeBuilder.tsx` | `supabase/functions/parse-resume/` | `localStorage` + `resume_drafts` | Partial | Live inline editable content, rich floating context menu, section reordering, custom font styling. |
| 5 | **Fit to 1 Page Auto-Tuning** | **Working** | `src/lib/autoFitToOnePage.ts` | Client algorithm | Saved in resume settings | Yes | Iteratively adjusts font size (11pt->9.5pt) and section spacing (16px->8px) to eliminate multi-page overflow. |
| 6 | **29 Professional Templates** | **Working** | `src/lib/resumeTemplates.tsx` | Client rendering | Preserved across switches | Yes | 29 verified templates including University/Corporate formats. No data loss when toggling between templates. |
| 7 | **Custom Sections & Headings** | **Partially Working** | `src/pages/tools/ResumeBuilder.tsx` | Dynamic JSON schema | `localStorage` / DB | Yes | Custom sections render properly, but spacing above newly created sections sometimes starts flush with previous content. |
| 8 | **Interactive Tailor Diff Preview** | **Working** | `src/components/TailorDiffPreviewModal.tsx` | Client `diff` package | Instant state apply | Yes | Allows side-by-side comparison of AI improvements with individual Accept/Discard buttons per bullet. |
| 9 | **Cover Letter Generator** | **Working** | `src/pages/tools/CoverLetterTool.tsx` | `supabase/functions/generate-cover-letter/` | Copy / Download | Yes | Generates high-impact tailored letters; allows direct copy and `.txt` export. |
| 10 | **Company Research Brief** | **Working** | `src/pages/tools/CompanyBriefTool.tsx` | `supabase/functions/company-brief/` | Ephemeral / Opt record | Yes | Extracts company mission, core values, culture insights, and 5 custom interview questions. |
| 11 | **Skill Gap Analysis** | **Working** | `src/pages/tools/SkillGapTool.tsx` | `supabase/functions/skill-gap/` | Ephemeral / Opt record | Yes | Maps missing hard/soft skills and recommends real courses (Coursera, Udemy, AWS Certs). |
| 12 | **Keyword Density & Mapping** | **Working** | `src/pages/tools/KeywordDensityTool.tsx` | `supabase/functions/ats-score/` | `localStorage` baseline | Yes | Displays JD vs Resume keyword frequency table and provides live score recalculation. |
| 13 | **Before / After Diff Tool** | **Working** | `src/pages/tools/DiffTool.tsx` | Client `DiffView.tsx` | In-memory | Yes | Uses word-level visual diff with green insertions and red strike-through deletions. |
| 14 | **ATS Compare (Multi-Resume)** | **Working** | `src/pages/tools/AtsCompareTool.tsx` | `supabase/functions/ats-score/` | In-memory | Yes | Compares up to 4 resumes simultaneously against a single target job description and highlights the winner. |
| 15 | **Recruiter View (6-Second Skim)** | **Working** | `src/pages/tools/RecruiterViewTool.tsx` | Client F-pattern simulation | In-memory | Yes | Animated 6-second timer simulating recruiter eye-tracking with heatmap overlay and scannability score. |
| 16 | **Application Tracker (Kanban/List)**| **Working** | `src/pages/Applications.tsx` | Postgres `job_applications` | Postgres DB | Yes | Complete job tracking pipeline (Applied, Interview, Offer, Rejected) with timeline events and salary logging. |
| 17 | **Resume History & Versioning** | **Working** | `src/pages/History.tsx` | Postgres `optimizations` & `resume_versions` | Postgres DB | Yes | Full historical archive of every generated resume, keyword score, and role title with restore capability. |
| 18 | **Vector PDF Export** | **Working** | `src/lib/resumeTemplates.tsx` | Serverless `/api/export-pdf.ts` | Local download | Yes | Chrome headless print engine produces 100% selectable, ATS-searchable text with embedded webfonts. |
| 19 | **Fallback Canvas PDF Export** | **Partially Working** | `src/lib/pdfExport.ts` | Client `html2canvas` + `jsPDF` | Local download | Yes | Generates image-based PDF if backend is unreachable. Not ATS-searchable (fails copy-paste test). |
| 20 | **DOCX Export** | **Working** | `src/lib/docxExport.ts` | Client `docx` library | Local download | Yes | Generates structured `.docx` files with true headings, tables, bullet runs, and ATS-friendly styles. |
| 21 | **TXT & Markdown Export** | **Working** | `src/lib/exportUtils.ts` | Client string formatter | Local download | Yes | Plain text formatted specifically for Workday, Taleo, and Greenhouse copy-paste input fields. |
| 22 | **User Authentication & Reset** | **Working** | `src/pages/Auth.tsx`, `ResetPassword.tsx` | Supabase Auth (Email/Pass) | Supabase Auth Session | Yes | Clean login, signup, password reset flow with input validation and rate-limit tracking. |
| 23 | **Subscription & Quota System** | **Working** | `src/pages/Pricing.tsx`, `razorpay.ts` | `supabase/functions/razorpay-*` | Postgres `profiles` & `payments` | Yes | Razorpay integration supporting Basic (₹49) and Pro (₹99) tiers with coupon and custom offer support. |
| 24 | **Admin Control Center & AI Ledger**| **Working** | `src/pages/Admin.tsx` | `supabase/functions/admin-*` | Postgres DB | Partial | Real-time user metrics, MRR, churn rate, AI token ledger, financial analytics, and coupon management. |
| 25 | **Public ATS Score Sharing** | **Working** | `src/pages/SharePage.tsx` | `supabase/functions/share-view/` | Postgres `resume_score_shares`| Yes | Shareable public URL (`/share/:token`) displaying animated score badge and social preview cards. |
| 26 | **JD URL Auto-Scraper** | **Partially Working** | `src/pages/Dashboard.tsx` | `supabase/functions/jd-from-url/` | Form state | Yes | Works on plain HTML job postings, but blocked on anti-bot/gated job boards (LinkedIn login-wall). |
| 27 | **Profile Image & Logo Cropper** | **Working** | `src/components/ImageCropperModal.tsx` | Client HTML5 Canvas | Base64 in resume state | Yes | Interactive crop and zoom modal supporting university logos and professional headshots. |
| 28 | **Template Preferences Wizard** | **Working** | `src/components/TemplatePreferencesWizard.tsx` | Client filtering | Local storage | Yes | 3-step onboarding wizard recommending styles (Modern, Classic, Executive) and palettes. |
| 29 | **Exit-Intent Lead Capture** | **Partially Working** | `src/components/ExitIntentPopup.tsx` | Supabase `leads` table | Postgres DB | Yes | Captures email on mouse leave; suffers from overly permissive RLS vulnerability on `leads` table. |
| 30 | **Interactive Onboarding Tour** | **Working** | `src/components/OnboardingTour.tsx` | Client step-through | Local storage flag | Yes | Highlights key builder controls (Templates, Auto-Fit, AI Polish, Export) for first-time users. |

---

## Audit Summary
- **Total Features Audited**: 30
- **Working**: 24 (80.0%)
- **Partially Working**: 6 (20.0%)
- **Broken**: 0 (0.0%)
- **Missing / Placeholder**: 0 (0.0%)
