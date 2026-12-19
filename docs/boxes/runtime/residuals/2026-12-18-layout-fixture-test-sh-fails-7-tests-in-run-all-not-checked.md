---
kind: entry
status: done
title: layout-fixture.test.sh fails 7 tests in run-all, not checked against HEAD
closed: 2026-12-19
created: 2026-12-18
entry_kind: residual
log:
- '2026-12-18 open created codescout:anonymous'
- '2026-12-19 open -> done codescout:anonymous'
status_since: 2026-12-19
---

codescout-companion/skills/box-layout/layout-fixture.test.sh failed 7 tests in run-all (box --json exit 2, .gitignore change). Not checked against HEAD. It reads nothing from session-bridge; peers have uncommitted box-layout changes.

**Promoted from:** scratch box of session 20871b4a-2d99-4824-9cc9-df21314702e7, entry 2026-12-18-layout-fixture-test-sh-fails-7-tests-in-run-all-not-checked (moved by the root view of session _codex-01a28ab4-4331-75b3-a8c1-7db67618295c)

## Closed

Rechecked on main at e75b0504 and 2cdd7061 with Codescout 0.15.0. layout-fixture.test.sh exited 0 with 37 passed and 0 failed on both runs. The seven failures from the earlier worktree did not reproduce.
