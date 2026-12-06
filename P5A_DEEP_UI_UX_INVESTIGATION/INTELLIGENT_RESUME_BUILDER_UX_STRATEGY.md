# Intelligent Resume Builder UX Strategy

- **Current P4E Friction:** `IntelligentAssistantPanel` opens as a `410px` overlay drawer (`p4e_assistant_workspace_1440.png`) while the Formatting panel remains open, partially covering the right edge of the document preview on `1440px` and below.
- **P5D Workspace Layout:** Auto-collapse the Formatting panel when the Assistant drawer opens (or dock a single shared right-side inspector with `Format | Assistant | ATS | Versions` tabs) so the live A4/Letter preview retains full horizontal breathing room and crisp Fit scaling.
- **Mobile Builder:** Replace the overflowing top icon toolbar (`clippedRight: 8` at `320px`) with a clean 2-button mobile header + overflow menu (`More`) and dedicated `Edit | Preview | Assistant` bottom navigation.
