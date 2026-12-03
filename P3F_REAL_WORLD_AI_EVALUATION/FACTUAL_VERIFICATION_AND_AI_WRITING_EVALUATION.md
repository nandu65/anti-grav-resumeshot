# Factual Verification & AI Writing Evaluation (P3F)

## 1. Shared Factual Verifier Stress-Test Summary
- **P3C 16-Case Writing Verifier**: `tp=12, fp=0, tn=4, fn=0` (`precision=1.0, recall=1.0`).
- **P3D 16-Case Cover Letter Verifier**: `tp=5, fp=0, tn=11, fn=0` (`precision=1.0, recall=1.0`).
- **P3E Contextual Claim Classifier**: Correctly separates `candidate_intention` (`"applying for the FP&A Manager role"`), `employer_requirement`, `career_aspiration`, and `company_factual` from `candidate_resume` claims while blocking manual unsupported `Kubernetes`/`Python` edits and unverified metrics.
- **Deterministic Fallback**: Provides genuine non-identical wording/punctuation normalization and coherent evidence-grounded cover letters without fabricating achievements or raw JD text.
