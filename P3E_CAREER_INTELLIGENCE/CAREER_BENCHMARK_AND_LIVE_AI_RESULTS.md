# Career Benchmark & Live AI Results (P3E)

## 1. 40-Profile Synthetic Career Intelligence Benchmark
- Executed in [atsEngineV3P3E.test.tsx](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/test/atsEngineV3P3E.test.tsx); raw artifact saved at [career_intelligence_benchmark_40.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P3E_CAREER_INTELLIGENCE/artifacts/career_intelligence_benchmark_40.json).
- **Results**:
  - `totalProfiles`: `40` (spanning Finance, Audit, CA, Banking Ops, IB, Software/Frontend Eng, Data Analyst, Growth/Product Marketing, Sales, HR, Supply Chain, Legal, Healthcare, UX Design, Consulting, Product Management, Accounting Switcher, and Incomplete Profile).
  - `regulatedViolationCount`: `0` (zero non-credentialed profiles recommended a regulated role as `directly_aligned`).
  - `domainAlignedCount`: `>= 36/40` matched expected domain or insufficient-evidence notice.

## 2. Live AI Provider Quota Status
- As verified at the end of P3D and handled by `ProviderCircuitBreaker` ([providerResilience.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/ai/providerResilience.ts)), the development `GEMINI_API_KEY` remains at project/free-tier `HTTP 429` quota exhaustion (`gemini-3-flash-preview`) and `HTTP 503` (`gemini-flash-latest`).
- Per strict non-bypass and non-fabrication rules, P3E did not rotate keys or fabricate live AI completions; deterministic career intelligence, contextual claim classification, cover letter fallback, and interview prep executed cleanly with zero provider failures.
