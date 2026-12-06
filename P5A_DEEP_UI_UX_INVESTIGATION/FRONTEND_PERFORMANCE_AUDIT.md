# Frontend Performance Audit

Evidence: `performance/perf_audit.json` (Playwright Navigation & Paint Timing against production `vite preview`).

- **Landing (`/`):** `loadMs: 6618`, `fcpMs: 6512`, `domInteractiveMs: 4627`. Root causes: `src/index.css:1` eagerly imports 15 Google Font families (`Bodoni Moda`, `Fraunces`, `Playfair Display`, etc. used only in resume templates), plus `index.js` (`977 kB`) and `GlobalCursorSpotlight`.
- **Lazy-Loaded Tool Routes (warm cache):** `fcpMs: 92–276ms`, `domInteractiveMs: 22–72ms`, `loadMs: 1280–1366ms`.
- **P5B Optimization Plan:** Load only `Inter` + `Plus Jakarta Sans` globally; lazy-load template-specific Google Fonts only inside `/builder` and template previews.
