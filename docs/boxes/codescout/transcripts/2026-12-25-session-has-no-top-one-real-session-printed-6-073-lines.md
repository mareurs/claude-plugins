---
kind: entry
status: open
title: 'session has no --top: one real session printed 6,073 lines'
created: 2026-12-25
entry_kind: friction
log:
- '2026-12-25 open created codescout:43a23936-25e7-4fd2-b484-f11544bf98da'
status_since: 2026-12-25
---

**What happened:** `errors`, `cost` and `skills` stop at 30 rows and say how many they left out; `session <id>` prints everything.

**Also small:** the tests of the verbs do not cover `--top` of `cost`, `stderr` against `error` in `errors`, and rows with missing fields.

**Worth keeping:** the same `--top` for `session`, with the count of the lines left out.
