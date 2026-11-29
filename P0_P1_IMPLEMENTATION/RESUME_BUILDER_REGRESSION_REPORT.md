# Resume Builder Regression Report: ResumeShot.in

**Document Version:** 1.0.0  
**Date:** November 29, 2026  
**Module:** Interactive Resume Builder & Multi-Template Engine  

---

## 1. Scope of Testing

Comprehensive testing of the interactive Resume Builder across all 29 built-in templates:
1. Modern
2. Classic
3. Compact
4. Executive
5. Creative
6. Minimal
7. Timeline
8. Elegant
9. Sidebar Dark
10. Photo Header
11. Centered Serif
12. Banner Photo
13. Teal Left
14. Photo Grid
15. Logo Boxed
16. Nordic
17. Ivy League
18. Tech Dark
19. Monogram Blue Frame
20. Emerald Left Timeline
21. Hexagon Editorial
22. Slate Node Timeline
23. Centered Dual Column
24. Teal Duo Banner
25. Taupe Header Split
26. Amber Ribbon
27. Slate Frame Sidebar
28. Burgundy Boxed Monogram
29. Christ Template

---

## 2. Verified Capabilities & Test Outcomes

### 2.1 Multi-Page Pagination & Visual Boundary Lines
- **Page Break Boundaries:** Clearly rendered at intervals of 1123px (A4 height).
- **Green ATS Safe Line:** Rendered at `top - 35px` with badge `✓ Page N Safe ATS Limit`.
- **Red Cutoff Line:** Rendered at `top - 1px` with badge `✂ Page N Cutoff (Overflows to Page N+1)`.
- **Page 2 Background Height:** When content overflows into Page 2, `sheetWrapRef` and `.resume-root-container` dynamically allocate `min-height: 2246px` and `height: 2246px`. The entire Page 2 is 100% pure white, eliminating grey/unfilled zones. **PASSED**

### 2.2 Section Spacing & Heading Alignment
- **Skills Heading Gap:** Fixed heading margin and section top spacing. The Skills section no longer starts abruptly without a gap.
- **Dynamic Slider Support:** Adjusting section spacing in the Document Formatting sidebar smoothly updates all template sections in real-time. **PASSED**

### 2.3 Custom Sections & Headings ("DISCLOSURE")
- Added missing `case "projects":` and `default: { custom sections }` in `CenteredSerifPreview`, `IvyLeaguePreview`, and static templates.
- Verified that adding a "DISCLOSURE" section ("I hereby declare that the information provided above is true to the best of my knowledge") appears immediately in the live preview and exports cleanly across all 29 templates. **PASSED**

### 2.4 Bullet Point Insertion, Deletion, and Toggling
- Clicking "Add Bullet Point Below (+)" creates a new editable bullet item.
- Clicking "Remove Bullet Point (•)" or pressing `Alt+B` adds `.no-bullet` and hides the pseudo bullet cleanly.
- Clicking "Delete Row / Line" deletes the current row with undo capability. **PASSED**

### 2.5 1-Click "Fit to 1 Page" Auto-Tuning
- Evaluates true content bottom using `getTrueContentBottom(container)`.
- If content overflows, calculates exact combination of section spacing (14px -> 10px), paragraph spacing (6px -> 3px), line spacing (1.35 -> 1.22), and font size (11pt -> 10.5pt) to snap the resume onto a single A4 page. **PASSED**
