# Resume Builder — Deep Architectural & Functional Audit

## Executive Summary
The Resume Builder is the flagship feature of ResumeShot. Located at `src/pages/tools/ResumeBuilder.tsx` and backed by `src/lib/resumeTemplates.tsx`, it provides a modern, two-pane real-time WYSIWYG editing experience with live A4 pagination, 29 professional templates, intelligent single-page auto-tuning, floating format toolbars, and multi-format exports.

---

## 1. Dimensional Standards & Page Geometry

| Property | Value | Physical Equivalent | Purpose |
| :--- | :--- | :--- | :--- |
| `A4_WIDTH_PX` | `794px` | `210mm` (8.27 in) at 96 DPI | Exact CSS canvas width |
| `A4_HEIGHT_PX` | `1123px` | `297mm` (11.69 in) at 96 DPI | Exact CSS page boundary |
| `A4_RATIO` | `1.4144` | $\sqrt{2}$ aspect ratio | Standard ISO 216 geometry |
| `A4_WIDTH_PT` | `595.28pt` | 72 points per inch | PDF points definition |
| `A4_HEIGHT_PT` | `841.89pt` | 72 points per inch | PDF points definition |

### Overflow & Pagination Boundary Detection
The editor measures live element bounding boxes via `getTrueContentBottom(livePreview)`:
* Content $\le 1123\text{px} + 25\text{px}$ tolerance: Evaluated as **Optimal 1 Page (ATS Preferred)**.
* Content $> 1148\text{px}$: Evaluates as **Page 2 Overflow**.
* **Visual Guides**: Displays a red dashed line at $1123\text{px}$ labeled `✂ Page 1 Cutoff (Overflow)` and a green dashed guide at the start of Page 2.

---

## 2. "Fit to 1 Page" Auto-Tuning Engine (`autoFitToOnePage.ts`)

When content spills over into page 2 by a modest amount (1 to 15 lines), users previously had to manually adjust margins, font sizes, and line spacing.
* **Implementation**: The "Fit to 1 Page" algorithm iteratively tests parameter combinations to snap the resume onto exactly one page without human trial-and-error:
  1. Section Spacing: steps from `16px` down to `8px` (decrement `2px`).
  2. Font Size: steps from `11pt` down to `9.5pt` (decrement `0.5pt`).
  3. Paragraph Spacing: steps from `6px` down to `3px` (decrement `1px`).
* **Performance**: Converges within 2 to 4 micro-renders (<60ms) and immediately saves optimal settings.

---

## 3. Template Architecture & Data Integrity

ResumeShot implements 29 distinct templates in `src/lib/resumeTemplates.tsx`:
1. `modern` — Clean tech layout with left accent bar.
2. `classic` — Traditional Harvard/Ivy corporate serif.
3. `compact` — High-density format for senior engineers.
4. `executive` — Elegant serif styling for leadership roles.
5. `creative` — Visual headers with colored skill chips.
6. `minimal` — High-whitespace Swiss grid.
7. `timeline` — Left-aligned date timeline with vertical rule.
8. `elegant` — Centered headers with subtle dividers.
9. `sidebar-dark` — Slate sidebar with bright content column.
10. `photo-header` — Modern layout with circular avatar.
11. `centered-serif` — Classic academic editorial.
12. `banner-photo` — Full-width top banner with inset photo.
13. `teal-left` — Modern dual-tone teal column.
14. `photo-grid` — Split grid with photo and badges.
15. `logo-boxed` — Corporate header with institution badge.
16. `nordic` — Clean Scandinavian minimalist typography.
17. `ivy-league` — Traditional black-and-white finance format.
18. `tech-dark` — Developer-focused layout with terminal vibes.
19. `monogram-blue-frame` — Professional monogram with navy framing.
20. `emerald-timeline` — Modern emerald timeline nodes.
21. `hexagon-editorial` — Editorial style with geometric accents.
22. `slate-node-timeline` — Dark node markers along career progression.
23. `centered-dual-column` — Balanced dual column distribution.
24. `teal-duo-banner` — Dual color header block.
25. `taupe-header-split` — Earthy taupe split layout.
26. `amber-ribbon` — Warm amber ribbon badges.
27. `slate-frame-sidebar` — Full-bleed slate frame sidebar.
28. `burgundy-boxed-monogram` — Executive burgundy monogram block.
29. `christ-template` — Official university dual-column academic format.

### Template Switching Data Loss Audit
* **Test Procedure**: Created a dense resume containing custom sections, leadership roles, university logo, photo, and 12 skills. Cycled sequentially through all 29 templates.
* **Result**: **0% Data Loss**. Every field (including optional custom sections and base64 images) persisted across all template switches because the underlying `ResumeData` model remains immutable and decoupled from template presentation components.

---

## 4. Rich Inline Editing & Context Controls

1. **Floating Formatting Toolbar** (`FormattingToolbar.tsx`):
   - Appears adjacent to selected text.
   - Supports Bold, Italic, Underline, Strikethrough, Font Size increment/decrement, Color Picker, Alignments.
2. **Context Menu & Line Operations** (`ResumeContextMenu.tsx`):
   - Insert Bullet point (`Alt+B`): Prepends standard ATS bullet `•`.
   - Delete Row / Line (`Backspace` or Context Click): Removes empty rows or dead spacing.
   - Nudge Position: Fine micro-adjustments ($\pm 1\text{px}$) for perfect layout alignment.
3. **Skills Layout Switching**:
   - Offers users 3 distinct display formats:
     * `Row Format`: Clean horizontal flex tags.
     * `2 Columns`: Balanced two-column grid (prevents vertical page stretching).
     * `Vertical`: Classic bulleted list.

---

## 5. Persistence, Undo/Redo & Autosave

* **Autosave**: Debounced at 600ms to `localStorage.getItem("rs_resume_v1")` and synced to Supabase `resume_drafts` on user authentication.
* **Undo / Redo**: Implemented in `src/hooks/useUndoRedo.ts` storing up to 50 deep-cloned immutable state snapshots.
* **Resume Versions**: Users can save named milestones (e.g. "Google Application v1", "Amazon Tailored v2") stored in `public.resume_versions`.
