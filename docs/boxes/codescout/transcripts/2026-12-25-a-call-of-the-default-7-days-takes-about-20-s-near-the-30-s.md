---
kind: entry
status: open
title: a call of the default 7 days takes about 20 s; the default limit of run_command is 60 s (30 s in an older codescout)
created: 2026-12-25
entry_kind: friction
log:
- '2026-12-25 open created codescout:43a23936-25e7-4fd2-b484-f11544bf98da'
- '2026-12-25 edited:title codescout:43a23936-25e7-4fd2-b484-f11544bf98da'
status_since: 2026-12-25
---

**What happened:** `errors` took 16 to 22 s here, with 6 profiles. One script that read all projects was stopped at 110 s while the load of the machine was 58. The reader parses each line with a tool call or result of every project, because a command that leaves the project has its result under another folder.

**Also possible, not seen here:** `repository()` lists the worktrees that exist now, so calls made in a removed worktree outside the repository folder leave the default scope.

**Worth keeping:** SKILL.md states the time. Measure where it goes before a change.
