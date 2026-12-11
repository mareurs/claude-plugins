---
kind: entry
status: fixed
title: Buddy migration reporting omits newly imported summons history
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: low
status_since: 2026-12-11
---

**Summary:** CLI preview and apply omitted new summons entries. SessionStart could also report no migration when the only change was adding history and the legacy log stayed in place.

**Symptom:** CLI preview printed only configuration counters. The automatic path returned `None` after inserting a new distinct entry from a linked legacy log.

**Reproduction:** At baseline `fe4df17937c10c4e3956ee71b6337463c63e692f`, run `cd buddy && python3 -m pytest -q tests/test_migrate_global.py tests/test_hook_helpers.py -k 'summons_log_union_sorted_deduped or reports_history_without_configuration_changes'` with the regression tests from the fixing commit.

**Root cause:** History merge had no reported outcome and was skipped entirely by preview. The hook tested only successful configuration writes, new backups and source cleanup when deciding whether to display a summary.

**Evidence:** Both targeted tests failed before the fix. The final focused run passed the reporting cases and both existing concurrent-append cases.

**Fix:** Count distinct nonblank legacy entries absent from the shared log, using the existing merge rules. Preview reads without acquiring or creating the history lock. Apply measures and publishes under that lock. The CLI reports `history_added` and SessionStart includes successful additions in its summary.

**Tests added:** The CLI test covers duplicate rows, existing history, a write-free preview and a subsequent zero count. The automatic test covers a history-only import, a preserved link and no repeat announcement. Buddy passed 724 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** 2e064832d798d3de21f94f47885bde7a049a2a6a (main)
- **patch-id:** ea0f002ecb450c6b0b4788bf07b8780bf1635905
