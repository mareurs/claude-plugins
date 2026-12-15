---
kind: entry
status: fixed-verified
title: A cargo run in session-bridge/mcp-server without CARGO_TARGET_DIR leaves target/ inside the plugin, and the release of ANY plugin then fails pre-flight (test-session-bridge-build-target.sh, 2026-12-07, 4.4G)
closed: 2026-12-15
created: 2026-12-07
entry_kind: friction
friction_kind: other
log:
- '2026-12-07 inbox created codescout:474b43ce-7478-43f2-8127-fb23aca94d2d'
- '2026-12-15 inbox -> fixed-verified codescout:02d13af3-f848-4eb0-b0c8-f880594cbccf'
session: 474b43ce-7478-43f2-8127-fb23aca94d2d
severity: low
status_since: 2026-12-15
tool: release.sh
---

No detail given.

## Recurrence 2026-12-13

The same failure blocked a `release.sh session-bridge patch` today. `session-bridge/mcp-server/target` (4.6 GB, git-ignored, created 15:19 by another session) made `test-session-bridge-build-target.sh` fail the check "no target/ inside the plugin directory". The pre-flight stopped before any bump. The operator moved the directory aside to `~/.cache/cc-tmp/session-bridge-target-moved-aside` and the release then passed. The failing message (`FAIL: plugin dir (target/ exists)`) does not name the cause or the fix. A message that says "move or delete session-bridge/mcp-server/target, or set CARGO_TARGET_DIR" would save the diagnosis. Nothing stops the next stray `cargo run`: only the test catches it, late, inside a release.

## Closed

The failure message of tests/test-session-bridge-build-target.sh names the path, the cause and the fix (commit 4c4b9702). Not done: nothing stops a stray `cargo run` before the test sees it; a `build.target-dir` setting cannot name $HOME.
