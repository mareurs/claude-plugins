---
kind: entry
status: open
title: Buddy can publish stale configuration bytes after a source edit during metadata staging
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 open created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** A same-size edit with restored mtime after configuration bytes are copied can evade the final source check when Windows-style pathname metadata reports stable creation time as ctime.

**Reproduction:** At `48109255db080b3825bdcbf3548740542d1c20e5`, run migration against a newer legacy identity file and an older existing destination. Use the existing test helper for split pathname and descriptor change times. Wrap `shutil.copystat`; after it copies the metadata for a `.migration-copy-*` file, edit the original legacy source in place to the same size and restore its mtime.

**Evidence:** The local probe printed `staging_edit_injected=True replaced=1`. The source contained the modified label and the destination contained the earlier incoming label. The metadata behavior was simulated on Linux.

**Root cause:** The source descriptor is closed at the end of byte staging. After copying metadata, the copy checks the source only through pathname metadata. With a stable pathname ctime and restored mtime, that check accepts a later edit.

**Resume:** Add a regression for the edit immediately after metadata staging and recheck the selected descriptor stamp before publication. Keep the existing source-path and destination checks.
