---
kind: entry
status: fixed
title: Buddy migration can lose events appended to the destination summons log
closed: 2026-12-10
created: 2026-12-10
entry_kind: bug
log:
- '2026-12-10 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-10
---

## Observed

A regression test paused migration after reading the destination summons log, appended a genuine summon through the normal hook helper, and then resumed the replacement. The replacement erased the logged summon.

## Fixed

`4b63e6d1` serializes the destination history merge and the hook and command append paths using one shared lock. Resolving the log path gives aliases the same lock and preserves a destination symlink. Tests cover a concurrent invocation through both a regular file and a link, and exercise the real command helper's summon, dismiss, and introspect records. Buddy, OpenCode adapter, and Codex command conversion tests passed.
