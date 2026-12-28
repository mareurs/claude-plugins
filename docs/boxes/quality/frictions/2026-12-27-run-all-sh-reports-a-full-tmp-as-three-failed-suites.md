---
kind: entry
status: fixed-verified
title: run-all.sh reports a full /tmp as three failed suites
closed: 2026-12-28
created: 2026-12-27
entry_kind: friction
log:
- '2026-12-27 inbox created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-28 inbox -> fixed-verified codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: med
status_since: 2026-12-28
---

**Seen (run, 2026-12-27 23:59):** `CS_TEST_ALL=1 ./tests/run-all.sh` exit 1 after 9 minutes; failed: test-bump-version, test-release-guard, review-guard.test. The cause was "Disk quota exceeded" in /tmp (tmpfs 16 GB, per-user quota), which stands only deep in the log. All three passed alone minutes later. Session scratchpads under /tmp/claude-1000 held 11 GB.
**Cost:** one 9 minute run and a search for the cause.
**Would help:** run-all.sh looks for "Disk quota exceeded" or "No space left" in the output of a failed suite and says so beside its name.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-27-run-all-sh-reports-a-full-tmp-as-three-failed-suites

## Closed

`run-all.sh` names the failed suites whose output says that the disk is full, and the folder to free. Test: `tests/test-run-all-disk-full.sh` (red before the change).

- **SHA:** ea18f95c0ac853ab78ed9f9d4c632038391699a8 (main)
- **patch-id:** fc0b2f9881d2412d567495dc41e65b4c4ce83cda
