---
kind: entry
status: open
title: 'errors: 53 of 90 exit failures are one row that names no command, and 7 days takes 16 to 22 s'
created: 2026-12-25
entry_kind: friction
log:
- '2026-12-25 open created codescout:43a23936-25e7-4fd2-b484-f11544bf98da'
status_since: 2026-12-25
---

**What happened:** the first real run in this repository. The largest row, `53 run_command exit exit code N`, does not say which commands ended so, and a second script was needed to read them. No verb gives the number of calls per tool, so a failure rate needs a script too. The default period took 16 s and 22 s; `run_command` stops at 30 s, and the machine was loaded.

**Also possible, not seen here:** `repository()` lists the worktrees that exist now, so calls made in a removed worktree outside the repository folder leave the default scope.

**Worth keeping:** split that row by the exit code and the first command, and print failures as `n of m` calls per tool.
