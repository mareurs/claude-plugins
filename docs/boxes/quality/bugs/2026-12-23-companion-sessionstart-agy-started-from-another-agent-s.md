---
kind: entry
status: open
title: 'companion SessionStart: agy started from another agent''s shell stamps its id into the parent agent''s codescout server slot'
created: 2026-12-23
entry_kind: bug
log:
- '2026-12-23 open created codescout:anonymous'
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

Observed on 2026-12-23 with the `agy` adapter (`harnesses/agy/codescout-companion`). Whether a nested `claude -p` triggers the same overwrite has not been checked yet.
