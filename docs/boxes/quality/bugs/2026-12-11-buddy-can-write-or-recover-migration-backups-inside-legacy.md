---
kind: entry
status: fixed
title: Buddy can write or recover migration backups inside legacy profiles through archive directory links
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** A link in the backup directory could route primary and content-addressed backups into a legacy Buddy directory. Recovery could also move an existing truncated archive and publish its replacement inside the legacy profile.

**Symptom:** Preview and apply accepted all three scenarios. A local probe confirmed that first backup, versioned backup and recovery each left a complete backup inside the later legacy profile.

**Reproduction:** At baseline `25c3006f7040b720157318a053a38857e181ff1d`, run `cd buddy && python3 -m pytest -q tests/test_migrate_global.py -k refuses_backup_writes_into_another_legacy_profile` with the regression test from the fixing commit.

**Root cause:** Configuration copying validated its resolved write path against the legacy roots. Backup creation and recovery resolved the archive directory but had no equivalent containment check.

**Evidence:** The targeted run reported six failures before the fix. The final focused run passed 18 legacy-output, backup retargeting and version-archive cases.

**Fix:** Check the physical archive path before planning or staging a new backup and before moving a truncated archive. Create new archive directories at the checked physical path and retain the publication-time retarget guard.

**Tests added:** `buddy/tests/test_migrate_global.py:722` covers first backup, versioned backup and truncated-archive recovery in preview and apply, preserving the legacy directory and file contents. Buddy passed 742 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** 7cbbc2c91e1ce2ba96c23e2e227c414812610d58 (main)
- **patch-id:** 4259473fc3c4f6b4a1965d1a1ac41d6fa74eafc2
