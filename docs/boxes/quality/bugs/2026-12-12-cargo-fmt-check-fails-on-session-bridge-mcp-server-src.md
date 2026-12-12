---
kind: entry
status: fixed
title: cargo fmt --check fails on session-bridge/mcp-server/src/sessions.rs and build.sh does not run it
closed: 2026-12-12
created: 2026-12-12
entry_kind: bug
log:
- '2026-12-12 open created codescout:110b3d92-050d-4f06-b188-c6ffaf526042'
- '2026-12-12 open -> fixed codescout:110b3d92-050d-4f06-b188-c6ffaf526042'
severity: low
status_since: 2026-12-12
---

**Summary:** what is broken, and who is affected.

**Symptom:** the exact observed behavior, verbatim.

**Reproduction:** copy-pasteable steps, with the output of `git rev-parse HEAD`.

**Root cause:** the mechanism, with `path:line`. Add one line for what measured it.

**Evidence:** quoted output, with its source.

**Fix:** where the change lives. A workaround stays `mitigated`.

**Tests added:** the regression test and its `path:line`, or why there is none.

**Resume:** the next concrete action.

## Now

Found 2026-12-12 while fixing the session-bridge discover test. cargo fmt --check in session-bridge/mcp-server reports a diff in src/sessions.rs near line 333 (the agy data_dir filter closure, in the code of commit f492e5ba). scripts/build.sh runs cargo test, clippy and install, never cargo fmt, so release.sh does not catch it. Low severity: formatting only. Fix: run cargo fmt on that file in its own commit, and decide whether build.sh should run cargo fmt --check.

## Closed

Fixed in f0685997: cargo fmt on sessions.rs, formatting only. fmt --check, clippy and the full cargo test run are green. Not done: build.sh still does not run cargo fmt --check, so a later unformatted edit is not caught at release. A new entry is the place for that, if it is wanted.
