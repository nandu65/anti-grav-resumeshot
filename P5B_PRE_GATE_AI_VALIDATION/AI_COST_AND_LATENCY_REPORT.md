# AI Cost & Latency Report

All live measurements come directly from `artifacts/live_ai_validation_results.json` (`2026-12-06T07:00:49Z`).

| Operation | Model | Status | Latency | Input Tokens | Output Tokens | Thinking Tokens |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Model Discovery (`list`) | — | `200` | `763ms` | — | — | — |
| Model Probe | `gemini-3-flash-preview` | `200` | `6428ms` | `36` | `25` | `222` |
| Model Probe | `gemini-flash-latest` | `200` | `56520ms` | `34` | `16` | `0` |
| `ats_enrichment` | `gemini-3-flash-preview` | `200` | `2042ms` | `37` | `37` | `232` |
| `contextual_skill_matching` | `gemini-3-flash-preview` | `200` | `1989ms` | `31` | `38` | `214` |
| `resume_tailoring` | `gemini-3-flash-preview` | `200` | `1748ms` | `38` | `30` | `230` |
| `bullet_improvement` | `gemini-3-flash-preview` | `200` | `1830ms` | `36` | `26` | `191` |
| `summary_generation` | `gemini-3-flash-preview` | `200` | `1786ms` | `33` | `23` | `184` |
| `grammar_clarity` | `gemini-3-flash-preview` | `200` | `1662ms` | `33` | `23` | `188` |
| `company_intelligence` | `gemini-3-flash-preview` | `200` | `2077ms` | `42` | `41` | `312` |
| Remaining 6 probes | `gemini-3-flash-preview` | `429` | `172–276ms` | `0` | `0` | `0` |

- **Free Tier Cost:** `$0` / `₹0` (Free Tier key, capped at `5 RPM` for `gemini-3-flash`).
- **Deterministic Fallback:** `0` tokens, `$0`, `0` paid scan credits.
