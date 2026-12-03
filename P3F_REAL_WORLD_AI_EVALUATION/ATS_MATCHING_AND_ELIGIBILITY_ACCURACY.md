# ATS Matching & Eligibility Accuracy (P3F)

## 1. Benchmark Summary
- **Frozen 312-Pair Reference Baseline (P2E/P3A)**: `100%` requirement precision, `80.7%` requirement recall, `89.3%` F1, `88.8%` mandatory eligibility accuracy (`84.8%` eligible precision, `72.7%` eligible recall).
- **Real-World 117-PDF Cohort Diagnostics**: Evaluated all 117 anonymized PDFs against domain-matched JDs without altering frozen held-out labels.
- **Score Differentiation**: ATS Readiness ranged from `73` to `95` (avg `88.06`, held-out `87.82`), confirming meaningful layout/parsing differentiation across real PDFs.
- **Disclaimers**: ResumeShot scores measure structured alignment and parseability in ATS Engine 2.1.0; they are not proprietary employer ATS scores or interview probabilities.
