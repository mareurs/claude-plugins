---
kind: entry
status: fixed
title: 'A Claude Code process whose comm is its version (2.1.357) is not recognised by comm: the companion then needs the registry row, session-bridge run.sh has no other signal'
closed: 2026-12-25
created: 2026-12-23
entry_kind: bug
log:
- '2026-12-23 open created codescout:69df702e-0cc5-4950-be1c-572775e0e22b'
- '2026-12-25 open -> fixed codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
severity: low
status_since: 2026-12-25
---

**Summary:** `isClaudeProcess` in the companion and `session-bridge/hooks/run.sh` look for a process with comm `claude`. A Claude Code started through its versioned binary has comm `2.1.357`.

**Symptom:** on 2026-12-23, `/proc/<pid>/comm` of several live Claude Code sessions read `2.1.357`; others read `claude`. Both have the same `exe`, `~/.local/share/claude/versions/2.1.357`.

**Effect, session-bridge (reproduced with renamed shells and a stub binary):** `codex > 2.1.357 > run.sh start` runs `hook start --harness codex`. With `codex > claude` it runs the Claude Code hook, as it should. `codex > agy > 2.1.357` is wrong in the same way.

**Effect, companion (not reproduced):** `isClaudeProcess` (`codescout-companion/hooks/lib.mjs`) also accepts a `sessions/<pid>.json` row. The comm signal is there for the time before that row is written. A nested Claude Code with a version as comm, whose hook runs before its row exists, would be walked through, and its id would go into the outer session's slot.

**Fix direction:** recognise the binary by `/proc/<pid>/exe` as well (a path under `claude/versions/`), in both `isClaudeProcess` copies and in `run.sh`. Add `agy` to the stop list of `run.sh`.

## Closed

Fixed in 45ed698f 0f0246b6 , with tests (tests/endpoints.rs, lib-core.test.mjs, test-session-bridge-run-sh.sh).
