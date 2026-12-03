# Local AI & Fine-Tuning Feasibility (P3F)

## 1. Local Ollama Hardware & Benchmark (`qwen3.5:4b` on RTX 5050 8GB VRAM)
- **Installed Models**: `qwen3.5:4b` (3.3 GB), `qwen3.5:4b-claude-64k` (3.3 GB), `qwen2.5-coder:7b` (4.7 GB) on `NVIDIA GeForce RTX 5050 Laptop GPU` (`8151 MiB` total, `7478 MiB` free).
- **Benchmark Results** ([ollama_local_benchmark.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P3F_REAL_WORLD_AI_EVALUATION/artifacts/ollama_local_benchmark.json)): `3/3` synthetic tasks (`structured_extraction`, `factual_verification`, `bullet_rewrite`) returned `HTTP 200` (`19.4s` cold, `4.3s–4.6s` warm) but `0/3` produced valid JSON under `num_predict: 256` because `qwen3.5:4b` consumed all 256 tokens in internal thinking blocks.
- **Conclusion**: Local Ollama is useful for offline R&D with larger token budgets (`>= 1024`) or non-thinking instruction models, but is **not** a production replacement for deterministic parsing or server-side Gemini.

## 2. Fine-Tuning Feasibility Assessment
- **Verdict**: **Do NOT fine-tune** at this stage.
- **Evidence**: Deterministic heading normalization (`E D U C A T I O N` -> `EDUCATION`), directional skill taxonomy, and domain-weighted ranking delivered immediate measurable gains (`-18.4%` missing education, `-14.3%` missing core sections) at `₹0` training/inference cost and zero PII exposure. Raw resumes are not supervised input/output training pairs and cannot be used for training without explicit consent and human annotation.
