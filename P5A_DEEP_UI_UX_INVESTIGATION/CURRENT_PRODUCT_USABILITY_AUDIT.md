# Current Product Usability Audit & Issue Severity Matrix

| ID | Route | Severity | Observation & Evidence | Recommended P5 Fix |
| :--- | :--- | :--- | :--- | :--- |
| UX-01 | `Navbar` / `localStorage` | **Critical** | `signOut()` does not clear `rs-current-resume*` or `rs-active-version-meta`; keys not user-scoped | Namespace local keys by `userId` & clear on signOut (P5B/P5D) |
| UX-02 | `/builder` (mobile) | **High** | `clippedRight: 8` at `320px/360px`, `7` at `390px`; `29` targets `<32px` (`mobile_element_audit.json`, `p5a_builder_320.png`) | Dedicated mobile action bar + bottom sheet (P5D) |
| UX-03 | `/` (Landing) | **High** | Unsupported `"100% ATS-tested"`, `"4.9/5"`, `"8,458+ tailored"`, fake live ticker (`p5a_landing_1440.png`) | Replace with honest product walkthrough & real capabilities (P5C) |
| UX-04 | `/tools/*` | **High** | Tools do not consume `rs-active-version-meta`; users must re-paste/re-upload resumes | Add shared Active Resume / Version selector (P5D) |
| UX-05 | `/` (Perf) | **Medium** | `fcpMs: 6512`, 15 Google Fonts loaded upfront (`src/index.css:1`) | Split builder fonts from app UI font (`Inter`/`Plus Jakarta`) (P5B) |
| UX-06 | `/auth`, `/builder` (A11y) | **Medium** | `/auth` `h1Count: 0`; `/builder` `h1Count: 18` from mini-previews (`a11y_audit.json`) | Add `<h1>` to Auth; use `div`/`p` inside mini-previews (P5B/P5D) |
