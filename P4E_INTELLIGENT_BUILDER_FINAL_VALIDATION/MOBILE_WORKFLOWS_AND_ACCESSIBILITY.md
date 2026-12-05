# P4E — Mobile Workflows & Accessibility

- **Viewports Tested (`artifacts/browser_workflows_p4e.json`):**
  - `mobile_360` (`360x780`): `horizontalOverflow: false` (`screenshots/p4e_mobile_360.png`, `screenshots/p4e_mobile_360_preview.png`).
  - `mobile_390` (`390x844`): `horizontalOverflow: false` (`screenshots/p4e_mobile_390.png`, `screenshots/p4e_mobile_390_preview.png`, `screenshots/p4e_mobile_assistant_390.png`).
  - `tablet_768` (`768x1024`): `horizontalOverflow: false` (`screenshots/p4e_tablet_768.png`).
- **Accessibility:** `IntelligentAssistantPanel` uses semantic `<aside aria-label>`, `role="tablist"` / `role="tab"` / `aria-selected`, labeled form inputs/selects, and `role="dialog"` on the collapsible drawer without introducing Radix accessibility warnings.
