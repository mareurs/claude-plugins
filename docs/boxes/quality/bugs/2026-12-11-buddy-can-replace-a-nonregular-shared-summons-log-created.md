---
kind: entry
status: fixed
title: Buddy can replace a nonregular shared summons log created after layout validation
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 open created codescout:anonymous'
- '2026-12-11 open -> fixed codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** A named pipe at the shared summons destination should be rejected. If it appears after layout validation but before the history stat, apply currently replaces it with a regular file. Preview reports a planned import.

**Reproduction:** At `2e064832d798d3de21f94f47885bde7a049a2a6a`, seed a legacy `summons.log` in a temporary profile. Wrap `_validate_output_layout` to call the real validator and then use `os.mkfifo(destination / "summons.log")`. Run migration in both modes with separate temporary directories.

**Evidence:** The local probe printed `apply=False history_added=1 fifo=True` and `apply=True history_added=1 fifo=False` after inspecting the resulting paths with `stat.S_ISFIFO`.

**Root cause:** The summons merge treats a nonregular destination like missing history while saving its metadata as the expected publication state. The write guard subsequently accepts the same FIFO.

**Fix:** Inspect the configured history path before previewing or merging. A present nonregular object reports a migration path conflict. Only an absent path supplies empty existing history.

**Tests added:** `buddy/tests/test_migrate_global.py:1168` verifies that a FIFO created after preflight is rejected for both configuration and history in preview and apply, preserving the original source and the FIFO. The two history cases failed before the fix. Ten focused cases, 726 Buddy tests and 216 OpenCode checks passed afterward.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** 82ebf86c128fdf51bcf0ac653afd3fa1263c58be (main)
- **patch-id:** e4590a719d479eb54a49e33176520290a25f3d60

## Closed

Commit `82ebf86c` rejects any present nonregular shared summons destination before reading or publishing. Preview and apply both report the conflict and preserve the FIFO and the source.
