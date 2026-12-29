---
kind: entry
status: done
title: 'session has no --top: one real session printed 6,073 lines'
closed: 2026-12-29
created: 2026-12-25
entry_kind: friction
log:
- '2026-12-25 open created codescout:43a23936-25e7-4fd2-b484-f11544bf98da'
- '2026-12-29 open -> done codescout:f0c65e78-2121-4078-ae91-2c891d4c5fc0'
status_since: 2026-12-29
---

**What happened:** `errors`, `cost` and `skills` stop at 30 rows and say how many they left out; `session <id>` prints everything.

**Also small:** the tests of the verbs do not cover `--top` of `cost`, `stderr` against `error` in `errors`, and rows with missing fields.

**Worth keeping:** the same `--top` for `session`, with the count of the lines left out.

## Closed

Commits 7a3104c4 and ee9fd5e2. The reader tests the raw line before it parses it, and a named session opens only its own files: 1 s for a session, 2 to 7 s for the other scripts on this repository (7 days, load 31), up to 15 s at a load above 50. `session.py` prints the last 100 lines (`--last`) and says how many it left out.
