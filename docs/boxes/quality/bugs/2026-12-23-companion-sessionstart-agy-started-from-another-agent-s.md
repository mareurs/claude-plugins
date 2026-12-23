---
kind: entry
status: fixed
title: 'companion SessionStart: agy started from another agent''s shell stamps its id into the parent agent''s codescout server slot'
closed: 2026-12-23
created: 2026-12-23
entry_kind: bug
log:
- '2026-12-23 open created codescout:anonymous'
- '2026-12-23 open -> fixed codescout:69df702e-0cc5-4950-be1c-572775e0e22b'
severity: medium
status_since: 2026-12-23
---

## Symptom

When an interactive Claude Code session runs `agy -p` through `codescout` `run_command`, the companion's `agy` adapter executes `codescout-companion/hooks/session-start.mjs` (lines ~56–90), which stamps every rendezvous slot whose `ppid` appears in the hook's process ancestry. Because the ancestry includes the outer Claude Code process, the parent session's rendezvous slot is overwritten with the nested `agy` conversation id.

From that point on, the outer session's `codescout box` writes are attributed to the nested `agy` id and its own scratch box appears empty.

## Workaround

Re-run `session-start.mjs` manually with the outer session's id and `source: resume`.

## Expected

Session-start slot stamping stops at the nearest harness process, or refuses to overwrite a rendezvous slot whose owning session is still alive.

## Scope note

Observed on 2026-12-23 with the `agy` adapter (`harnesses/agy/codescout-companion`). A nested `claude -p` and a nested Codex are covered by tests since before this bug (`codescout-companion/hooks/session-start.test.sh`, the `rendezvous (nested, …)` cases).

## Root cause

`ownAncestry()` ended at a Claude Code or Codex process and did not know `agy`, so it walked through it to the session above. The same walk was in `lib.mjs`, `core/lib-core.mjs` and `session-start.mjs`.

## Fix

The walk ends at a process with comm `agy` too. `session-start.mjs` now uses the walk of `lib.mjs`. Linux only, as for Codex: on macOS a nested `agy` or Codex is still walked through.

## Tests added

`codescout-companion/hooks/session-start.test.sh`, `rendezvous (nested, agy)` and `isCodexHost under agy`; `codescout-companion/hooks/core/lib-core.test.mjs`, "the walk stops at an agy process". Live check on 2026-12-23: with a real `agy -p` under a Claude Code session, the old hook replaced the outer id and the new one left it alone.

## Fix provenance

- **SHA:** 9af1129327d50151ab86c53c68b258a8eea1a896 (agy-post-compact-checkpoint)
- **patch-id:** 7f7655fad4383c1e88c1c6b81d1506860844a7dd

## Closed

The ancestry walk ends at an agy process; regression tests and a live check are in the entry.
