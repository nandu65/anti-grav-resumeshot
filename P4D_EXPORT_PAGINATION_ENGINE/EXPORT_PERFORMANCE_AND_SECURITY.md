# Export Performance and Security

## Export Timings (`artifacts/export_performance_samples.json`, 280 samples/format)
- **Native Vector PDF:** median `5.19 ms`, p95 `13.95 ms`, max `96.68 ms`
- **Editable DOCX:** median `24.22 ms`, p95 `65.37 ms`, max `206.88 ms`

## Browser Editor Responsiveness (`artifacts/playwright_p4d_results.json`)
- **Formatting Toggle (3 samples):** median `261 ms` (`[261, 296, 214]`)
- **Paper Size Switch (3 samples):** median `247 ms` (`[280, 247, 217]`)
- **Template Switch:** `1251 ms`

## Security & Privacy
- Preserved all P0/P1 fixes, SSRF protections, filename sanitization (`safeName`), zero private candidate data in artifacts, and zero scan credit consumption for export validation.
