# Live Writing Benchmark Results (P3C)

Executed **30 writing tasks** via [runLiveWritingAndP3BRevalidation.ts](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/scripts/runLiveWritingAndP3BRevalidation.ts) using `gemini-3-flash-preview` with `1,200 ms` request pacing across 6 task types and diverse industries. Raw artifact: [live_writing_benchmark_30.json](file:///c:/Users/Nandu%20Naidu/Downloads/resumetailor1-main/P3C_ADVANCED_AI_WRITING_INTELLIGENCE/artifacts/live_writing_benchmark_30.json).

## Aggregate Live Results
- **Total Writing Tasks Attempted**: `30`
- **Live AI Requests Succeeded**: **`17 / 30`** (`13` rate-limited requests fell back cleanly to deterministic mode)
- **Non-Identical Improvements Produced**: **`20 / 30`** (`17` AI + `3` deterministic non-identical improvements; `10` already-clean deterministic cases returned `0` unchanged suggestions rather than echoing original text)
- **Claim-Level Verification Outcomes**:
  - **`verified_wording`**: `18`
  - **`rejected_unsupported`**: `1`
  - **`requires_confirmation`**: `1`
