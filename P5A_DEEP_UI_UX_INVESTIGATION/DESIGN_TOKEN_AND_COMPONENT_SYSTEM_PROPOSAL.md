# Design Token & Component System Proposal

- **Current Token Audit (`src/index.css`, `tailwind.config.ts`):** Uses HSL variables (`--primary: 158 75% 38%`, `--radius: 0.875rem`), but mixes hardcoded hex backgrounds (`bg-[#090b0e]`, `bg-[#161922]`, `bg-[#10131a]`) across pages.
- **Proposed Semantic Tokens (for P5B):** `--bg-canvas`, `--bg-surface`, `--bg-elevated`, `--fg-primary`, `--fg-muted`, `--accent-primary`, `--border-subtle`, `--status-success|warning|error|info`, plus separate UI typography (`Inter` + `Plus Jakarta Sans`) decoupled from lazy-loaded resume template fonts.
- **Component Inventory (`49` `src/components/ui/` primitives):** Retain Radix primitives; consolidate duplicate page headers/toolbars and replace hardcoded `#161922` cards with semantic surface tokens.
