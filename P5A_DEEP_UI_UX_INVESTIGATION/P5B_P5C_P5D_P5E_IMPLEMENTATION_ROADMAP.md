# P5B–P5E Implementation Roadmap

- **P5B (Design System & Foundations):** Semantic CSS tokens (`--bg-canvas`, `--bg-surface`, etc.), light/dark theme parity, split template fonts out of `src/index.css`, fix `/auth` `<h1>` and mini-preview headings, user-scope `localStorage` & clear on `signOut`.
- **P5C (Public Website):** Redesign `/` (remove synthetic metrics/ticker), `/pricing` (preserve plans/quotas), `/auth`, and legal/trust copy.
- **P5D (Authenticated Product & Builder):** Unify Dashboard + Workspace IA, wire `rs-active-version-meta` consumption across all 8 `/tools/*` pages, dock Builder Formatting/Assistant panels cleanly, fix mobile toolbar clipping (`clippedRight: 0`).
- **P5E (Final UX Validation):** Cross-browser, mobile `320px`–`768px`, WCAG 2.2 AA, performance (`FCP < 1.5s`), and full export/round-trip regression gates.
