# Browser Rendering and Mobile Verification

- **Playwright Script:** `verify_p4c_ui.mjs` against production `vite preview` (`http://localhost:4173`)
- **Desktop Fit Verification:**
  - Formatting panel open: `vpWidth: 491`, `sheetVisualWidth: 441`, `clippedPx: 0`
  - Formatting panel closed: `vpWidth: 827`, `sheetVisualWidth: 777`
- **Viewport Overflow Checks (`scrollWidth === innerWidth`):**
  - `1920px`, `1440px`, `1024px`, `768px`, `390px`, `360px`: all `overflow: false`.
- **Screenshots:** `p4c_desktop_fit_panel_open_1440.png`, `p4c_desktop_fit_panel_closed_1440.png`, `p4c_template_gallery_35_1440.png`, `p4c_indian_mba_placement_1440.png`, `p4c_mobile_editor_360.png`, `p4c_mobile_preview_360.png`, `p4c_mobile_format_390.png`.
