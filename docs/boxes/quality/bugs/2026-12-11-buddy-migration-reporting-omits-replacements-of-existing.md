---
kind: entry
status: fixed
title: Buddy migration reporting omits replacements of existing configuration files
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: low
status_since: 2026-12-11
---

**Summary:** A migration could replace an older destination but report no migrated files, or give no SessionStart summary when it reused a backup and preserved a linked source.

**Symptom:** The manual migration summary showed the conflict and backup but omitted the replacement. The automatic path returned `None` even though the destination had the new bytes.

**Reproduction:** At baseline `05bf20c26406fe9376ccd8e76b3068c37f335be9`, run `cd buddy && python3 -m pytest -q tests/test_migrate_global.py tests/test_hook_helpers.py -k 'preview_matches_apply_across_legacy_profiles or reports_replacement_when_backup_is_reused'` with the regression tests from the fixing commit.

**Root cause:** `run` counted new destination files under `copied` and tracked divergent versions under `conflicts`, but had no separate count of those conflicts that replaced the destination. The hook used `copied` as its count of migrated configurations.

**Evidence:** Both targeted tests failed before the fix and passed afterward.

**Fix:** Track `replaced` in preview and apply, append it to the CLI summary, and include it in the SessionStart migrated-file total. Keep the existing meaning of `copied`.

**Tests added:** The CLI multi-profile test covers preview and apply reporting. The automatic migration test verifies an actual replacement when the backup is reused and its linked source remains. Buddy passed 723 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** 9eb0245fbd0a3e9f1879654b1aaa90f714529550 (main)
- **patch-id:** af4eb9ae4b213b17cb9a6828ad4db99030665af1
