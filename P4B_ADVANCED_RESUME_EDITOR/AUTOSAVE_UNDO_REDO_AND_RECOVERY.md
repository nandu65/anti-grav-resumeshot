# Autosave, Undo/Redo, and Recovery

## Canonical Draft Persistence & Recovery
- `ResumeBuilder.tsx` reads and writes `rs-current-resume-v2` as the authoritative canonical draft.
- Verified in Playwright `verify_p4b_ui.mjs` across full page reload: `recoveredAfterReload: true`.

## Multi-Tab Conflict Detection
- `detectMultiTabConflict` in `src/lib/builder/editorStateV2.ts` compares canonical document timestamps/versions across tabs.
- `ResumeBuilder.tsx` listens to `window.addEventListener("storage", ...)` to surface multi-tab edits safely without silent overwrites.
- Verified in `P4B_ADVANCED_RESUME_EDITOR/artifacts/content_preservation_benchmark.json` (`conflictDetected: true`).
