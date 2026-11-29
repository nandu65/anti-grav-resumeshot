# Evidence Standards, Data Provenance & Investigation Limitations

**Document ID**: RS-P2A-EVD-01  
**Project**: ResumeShot.in Technical Investigation  
**Author**: Lead Software Investigation Engineer  
**Classification**: Methodological Integrity & Evidence Standard  

---

## 1. Five-Tier Evidence Classification Framework

To uphold scientific rigor, every finding in this technical investigation is explicitly classified under one of five evidentiary tiers:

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

## 2. Evidence Classification Ledger by Platform

| Target Platform | Examined Feature | Assigned Tier | Concrete Evidence Artifact |
| :--- | :--- | :---: | :--- |
| **Reactive-Resume** | Schema validation & Page-Fit | **[A]** | `packages/schema/src/resume`, `proposal-page-fit.test.ts` in repo. |
| **Resume-Matcher** | Scoring weights & checks | **[A]** | `apps/backend/app/services/ats.py`, `checks.py` in repo. |
| **Jobscan** | Store state & 5 categories | **[A]** | Vue 3 bundle `index-DOwN3-6H.js` (`scanStore`, `AtsChip`). |
| **Resume.io** | Upload contract & reCAPTCHA | **[A]** | Webpack chunk `5965.05cf6481606b35dc.js` (`uploadCV`, `fetchCaptchaScoreToken`). |
| **Kickresume** | Ingestion form & redirect | **[B]** | DOM inspection of `#dropzone-input`, `data-redirect-url="/dashboard/analyse-resume/"`. |
| **Teal HQ** | Decoupled API & Recency | **[B]** | Network traces to `o3wtzy.tealhq.com/api/v1/track`, chunk `main-j46hc-3C.js`. |
| **Enhancv** | 27 Checks & Ghost Job Flag | **[B]** | Network endpoint `api.enhancv.com/api/jobFeed/search?includeGhostRisk=true`. |
| **Jobscan** | Internal Vector DB index | **[C]** | Synthetic test variations in skill token matching. |
| **Resume Worded** | Backend Celery / Redis queue | **[D]** | Polling response structure `{"task_id": "...", "status": "queued"}`. |
| **Workday / Taleo** | Exact internal parser weights | **[E]** | Proprietary closed-source enterprise software; inferred from candidate outcomes. |

---

## 3. Investigation Limitations & Unknowns

1. **Closed-Source Enterprise ATS Systems**:
   - Systems like Workday, Taleo, and SAP SuccessFactors do not expose public APIs for third-party auditing. Our conclusions regarding enterprise parser behavior are drawn from published documentation, recruiter interviews, and controlled empirical PDF uploads rather than source code decompilation.
2. **Proprietary LLM Fine-Tuning Prompts**:
   - While the JSON input payloads and UI suggestions of Rezi and Kickresume were captured, the exact system prompt metaprompts executing on OpenAI servers remain proprietary to their respective infrastructure.
3. **Dynamic WAF Variations**:
   - Platforms using Cloudflare Turnstile or reCAPTCHA v3 dynamically adjust challenge frequency depending on caller IP reputation. Automated tools were configured to use passive inspection to avoid triggering defensive rate-limiting mechanisms.
