---
kind: entry
status: inbox
title: run-all.sh reports a full /tmp as three failed suites
created: 2026-12-27
entry_kind: friction
log:
- '2026-12-27 inbox created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: med
status_since: 2026-12-27
---

**Seen (run, 2026-12-27 23:59):** `CS_TEST_ALL=1 ./tests/run-all.sh` exit 1 after 9 minutes; failed: test-bump-version, test-release-guard, review-guard.test. The cause was "Disk quota exceeded" in /tmp (tmpfs 16 GB, per-user quota), which stands only deep in the log. All three passed alone minutes later. Session scratchpads under /tmp/claude-1000 held 11 GB.
**Cost:** one 9 minute run and a search for the cause.
**Would help:** run-all.sh looks for "Disk quota exceeded" or "No space left" in the output of a failed suite and says so beside its name.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-27-run-all-sh-reports-a-full-tmp-as-three-failed-suites
