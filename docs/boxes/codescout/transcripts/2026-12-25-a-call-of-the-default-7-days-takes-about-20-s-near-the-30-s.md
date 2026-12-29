---
kind: entry
status: done
title: a call of the default 7 days takes about 20 s; the default limit of run_command is 60 s (30 s in an older codescout)
closed: 2026-12-29
created: 2026-12-25
entry_kind: friction
log:
- '2026-12-25 open created codescout:43a23936-25e7-4fd2-b484-f11544bf98da'
- '2026-12-25 edited:title codescout:43a23936-25e7-4fd2-b484-f11544bf98da'
- '2026-12-29 open -> done codescout:f0c65e78-2121-4078-ae91-2c891d4c5fc0'
status_since: 2026-12-29
---

**What happened:** `errors` took 16 to 22 s here, with 6 profiles. One script that read all projects was stopped at 110 s while the load of the machine was 58. The reader parses each line with a tool call or result of every project, because a command that leaves the project has its result under another folder.

**Also possible, not seen here:** `repository()` lists the worktrees that exist now, so calls made in a removed worktree outside the repository folder leave the default scope.

**Worth keeping:** SKILL.md states the time. Measure where it goes before a change.

## Closed

Commits 7a3104c4 and ee9fd5e2. The reader tests the raw line before it parses it, and a named session opens only its own files: 1 s for a session, 2 to 7 s for the other scripts on this repository (7 days, load 31), up to 15 s at a load above 50. `session.py` prints the last 100 lines (`--last`) and says how many it left out.
