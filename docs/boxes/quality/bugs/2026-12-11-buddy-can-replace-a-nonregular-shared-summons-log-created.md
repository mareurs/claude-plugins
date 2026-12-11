---
kind: entry
status: open
title: Buddy can replace a nonregular shared summons log created after layout validation
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 open created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** A named pipe at the shared summons destination should be rejected. If it appears after layout validation but before the history stat, apply currently replaces it with a regular file. Preview reports a planned import.

**Reproduction:** At `2e064832d798d3de21f94f47885bde7a049a2a6a`, seed a legacy `summons.log` in a temporary profile. Wrap `_validate_output_layout` to call the real validator and then use `os.mkfifo(destination / "summons.log")`. Run migration in both modes with separate temporary directories.

**Evidence:** The local probe printed `apply=False history_added=1 fifo=True` and `apply=True history_added=1 fifo=False` after inspecting the resulting paths with `stat.S_ISFIFO`.

**Root cause:** The summons merge treats a nonregular destination like missing history while saving its metadata as the expected publication state. The write guard subsequently accepts the same FIFO.

**Resume:** Add a regression for a FIFO appearing between preflight and the history stat. Reject any present nonregular destination before previewing or merging.
