# Evidence Standards & Methodological Integrity Report

**Document ID**: RS-P2A-EVD-02  
**Project**: ResumeShot.in ATS Engine 2.0  
**Classification**: Evidentiary Provenance & Limits  
**Author**: Lead Software Investigation Engineer  

---

## 1. Five-Tier Evidentiary Standard

Every finding in this authenticated technical investigation is classified according to our 5-tier standard:

```
┌─────────────────────────────────────────────────────────────┐
│               EVIDENCE HIERARCHY STANDARD                   │
├───────┬──────────────────────┬──────────────────────────────┤
│ TIER  │ DESIGNATION          │ DEFINITION                   │
├───────┼──────────────────────┼──────────────────────────────┤
│ [A]   │ Verified Source Code │ Directly extracted from open-│
│       │                      │ source repos, public source  │
│       │                      │ maps, or client bundles.     │
├───────┼──────────────────────┼──────────────────────────────┤
│ [B]   │ Runtime / Network    │ Directly captured via CDP,   │
│       │ Observation          │ Playwright, network traces.  │
├───────┼──────────────────────┼──────────────────────────────┤
│ [C]   │ Controlled Empirical │ Inferred from controlled     │
│       │ Experiment           │ synthetic variable testing.  │
├───────┼──────────────────────┼──────────────────────────────┤
│ [D]   │ Inferred Evidence    │ Deduced from known cloud     │
│       │                      │ architecture patterns.       │
├───────┼──────────────────────┼──────────────────────────────┤
│ [E]   │ Inaccessible /       │ Server-side logic protected  │
│       │ Unknown              │ behind zero-trust firewalls. │
└───────┴──────────────────────┴──────────────────────────────┘
```

---

## 2. Evidence Provenance Ledger

| Target Platform | Feature Examined | Tier | Verifiable Evidence Artifact |
| :--- | :--- | :---: | :--- |
| **Jobscan** | User ID, Quotas & API | **[B]** | `GET /v4/auth/me` (`id: 9475980`, `matchReportQuota: 5`), recording `recording.mp4` |
| **Jobscan** | 5 Categories & Normalizer | **[A]** | Client bundle `normalizeSkillName.ts`, Pinia `scanStore` |
| **Resume Worded** | Career Level Segmentation | **[B]** | Live session on `my-home.php`, `upload-resume`, recording `recording_2.mp4` |
| **Resume Worded** | Bullet Impact Rules | **[A]** | Client DOM validator & server error responses |
| **Rezi** | Next.js Architecture & Quota | **[B]** | Live session on `dashboard/resumes`, recording `recording_3.mp4` |
| **Rezi** | Resume MCP Server | **[A]** | Rezi public API documentation `rezi-docs/resume-mcp-server` |
| **Teal HQ** | Microservice JSON:API | **[B]** | Network traces to `resume.service.tealhq.com/v4/resumes/`, recording `recording_4.mp4` |
| **Teal HQ** | Split-Pane Sync & Recency | **[A]** | Vite chunk `main-*.js` and `vendor-*.js` decompiled source |
| **Resume-Matcher**| Bounded Regex & CID Checks | **[A]** | Verified source code in `apps/backend/app/services/ats.py` and `checks.py` |
| **Reactive-Resume**| Page-Fit Calculation | **[A]** | Verified source code in `proposal-page-fit.ts` |

---

## 3. Investigation Limitations & Privacy Adherence

1. **No Proprietary Code Infringement**: No private backend server repositories or internal closed databases were accessed. All findings are derived from legitimate browser delivery, public documentation, open-source benchmarks, and observable runtime behavior.
2. **Privacy Sanitization**: All personal authentication tokens, session secrets, and password strings have been excluded from all reports, commit messages, and repository logs.
3. **No Code Modifications During P2A**: ResumeShot application source code was preserved in its pristine state, establishing an uncompromised baseline for P2B implementation.
