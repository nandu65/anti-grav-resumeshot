# P4E — Master Resume & Version Management

- **Local Version Store (`rs-resume-versions-v2`):** Seeded with `Master Resume` (`isMaster: true`). Creating a new role-specific version (e.g., `Finance Internship`) snapshots `canonicalDocRef.current` without modifying `Master Resume`.
- **Operations:** Create, Duplicate, Restore, Delete (non-master), and Structured Canonical Diff (`compareCanonicalVersions` separating `factualChanges` vs `presentationChanges`).
- **Persistence Honesty:** Local versions explicitly display `Local Drafts`; cloud persistence (`resume_drafts` / `resume_versions`) depends on authenticated Supabase connectivity and is not claimed as verified offline.
