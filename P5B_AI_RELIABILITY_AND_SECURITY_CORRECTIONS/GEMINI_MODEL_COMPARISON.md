# Gemini Model Comparison — P5B Pre-Gate

**Branch**: `p5b-ai-reliability-security-corrections`  
**Artifact**: [gemini_model_comparison.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P5B_AI_RELIABILITY_AND_SECURITY_CORRECTIONS/benchmarks/gemini_model_comparison.json)

## 1. Benchmark Conditions

- Paced sequential probes spaced at 13s+ intervals to respect the observed **5 RPM** free-tier rate limit on `.env.local` `GEMINI_API_KEY`.
- Each model was tested for HTTP status, end-to-end latency, structured JSON schema compliance (`schemaOk`), and hallucination resistance where probed.

## 2. Observed Results

| Model | HTTP Status | Latency (ms) | Schema Valid | Notes |
| --- | --- | --- | --- | --- |
| `gemini-3-flash-preview` | `200 OK` | `5428` | `true` | Primary complex JSON & synthesis model |
| `gemini-3.5-flash` | `200 OK` | `7346` | `true` | Higher latency; clean structured JSON |
| `gemini-3.5-flash-lite` | `200 OK` | `1728` | `true` | Fast, `hallucinationResistant: true`; ideal high-frequency default |
| `gemini-3.1-flash-lite` | `200 OK` | `1734` | `true` | Fast lite variant |
| `gemini-flash-latest` | `200 OK` | `6025` | `true` | `hallucinationResistant: true`; reliable fallback |
| `gemini-flash-lite-latest` | `200 OK` | `1326` | `true` | Fastest response, `hallucinationResistant: true` |

## 3. Routing Recommendation

- **High-frequency / low-latency tasks** (bullet discovery, interview prep, skill gap, JD extraction, career intelligence): `gemini-3.5-flash-lite` (`1728ms`).
- **Complex multi-paragraph / reasoning tasks** (cover letter, resume parsing/generation, company brief): `gemini-3-flash-preview` (`5428ms`).
- **Fallback chain**: `gemini-3-flash-preview` -> `gemini-3.5-flash-lite` -> `gemini-flash-latest`.
