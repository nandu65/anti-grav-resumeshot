# Live AI Feature Validation — P5B Pre-Gate

**Branch**: `p5b-ai-reliability-security-corrections`  
**Artifact**: [live_6_features_and_company_grounding.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P5B_AI_RELIABILITY_AND_SECURITY_CORRECTIONS/artifacts/live_6_features_and_company_grounding.json)

## 1. Objective

Retest the 6 AI features that previously hit `429` rate-limit errors in the pre-gate audit (`achievement_discovery`, `cover_letter`, `interview_prep`, `career_intelligence`, `skill_gap`, `jd_extraction`) using `13.5s` request pacing.

## 2. Live Probe Results (6/6 Feature Probes Passed)

| Feature | Model Used | HTTP Status | Latency (ms) | JSON Valid | Input / Output Tokens |
| --- | --- | --- | --- | --- | --- |
| `achievement_discovery` | `gemini-3.5-flash-lite` | `200 OK` | `1054` | `true` | Live token counts recorded in artifact |
| `cover_letter` | `gemini-3-flash-preview` | `200 OK` | `3366` | `true` | Live token counts recorded in artifact |
| `interview_prep` | `gemini-3.5-flash-lite` | `200 OK` | `1240` | `true` | Live token counts recorded in artifact |
| `career_intelligence` | `gemini-3.5-flash-lite` | `200 OK` | `872` | `true` | Live token counts recorded in artifact |
| `skill_gap` | `gemini-3.5-flash-lite` | `200 OK` | `822` | `true` | Live token counts recorded in artifact |
| `jd_extraction` | `gemini-3.5-flash-lite` | `200 OK` | `665` | `true` | Live token counts recorded in artifact |

## 3. Cover Letter Intent vs Factual Claim Classification

Verified in [p5bAiReliabilityAndStorage.test.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/test/p5bAiReliabilityAndStorage.test.ts) against [claimClassifier.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/tailoring/claimClassifier.ts) and [coverLetterEngine.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/src/lib/ats-engine-v2/coverLetter/coverLetterEngine.ts):
- `"I am applying for the FP&A Manager position at Infosys."` classifies as `claimType: "candidate_intention"` with `requiresFactualVerification: false`.
- Grounded candidate statements pass `verifyCoverLetterParagraph` (`verified` / `supported_clarification`).
- Unverified fabricated metrics (`"$99M"`, `"14 countries"`) are flagged as `unsupported` / `requires_confirmation`.
