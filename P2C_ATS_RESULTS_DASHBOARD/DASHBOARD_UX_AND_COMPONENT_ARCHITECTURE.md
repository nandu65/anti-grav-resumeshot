# Dashboard UX & Component Architecture

## 1. Component Hierarchy (`src/components/ats-v2/`)
- `AtsResultsDashboardV2.tsx` — Analysis header, 3 score cards, responsive 8-tab bar (`Overview`, `Job Match`, `Skills`, `Experience`, `Qualifications`, `ATS Readiness`, `Writing Quality`, `Recommendations`), `General Audit` mode adaptation, and `React.lazy` `<Suspense>` boundaries.
- `ThreeScoreCards.tsx` — Independent score cards with expandable calculation breakdown and reconciliation sum.
- `OverviewPanel.tsx` — `MandatoryEligibilityPanel` and `RequirementCoveragePanel`.
- `SkillIntelligencePanel.tsx` — Filterable/searchable requirement list + sticky `Resume Evidence Inspector`.
- `ExperienceAndQualificationsPanel.tsx` — `ExperienceIntelligencePanel` and `QualificationsPanel`.
- `DocumentDiagnosticsPanel.tsx` — Categorized parseability & layout health checks.
- `WritingQualityPanel.tsx` — Recruiter quality metrics & safe working-copy bullet editor.
- `RecommendationsAndComparePanel.tsx` — Prioritized action plan + responsive side-by-side comparison.
- `apiClient.ts` — Client-side PDF/DOCX extraction + authenticated `supabase.functions.invoke("ats-score-v2")` + `AtsEngineV2ResultSchema` validation + full error/quota/flag state mapping.

## 2. Bundle & Lazy-Loading Performance
Measured via `vite build --mode development`:
- `Results` chunk: `55.69 kB` (`15.07 kB` gzip) — V2 dashboard and `taxonomy` (`93.26 kB`) are excluded from the initial `Results` load until V2 is opened.
- `AtsResultsDashboardV2`: `23.52 kB` (`6.21 kB` gzip)
- Lazy tab chunks: `SkillIntelligencePanel` (`8.79 kB`), `ExperienceAndQualificationsPanel` (`10.47 kB`), `DocumentDiagnosticsPanel` (`6.41 kB`), `WritingQualityPanel` (`6.27 kB`), `RecommendationsAndComparePanel` (`4.86 kB`).

## 3. Captured Visual Evidence (`P2C_ATS_RESULTS_DASHBOARD/screenshots/`)
- `desktop_job_specific_overview.png` (`1440x900`)
- `mobile_390_overview.png` (`390x844`) & `mobile_360_overview.png` (`360x800`)
- `general_audit_mode.png`
- `skill_intelligence_and_evidence.png`
- `experience_intelligence.png`
- `document_diagnostics_unreadable.png`
- `writing_quality_feedback.png`
- `recommendations_and_compare.png`
