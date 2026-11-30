---
kind: entry
status: open
title: 'A REPL script shell call run for the script: Haiku scripts fall from 5.3 to 1.0 and tokens from 290K to 79K on X4, no run sees a cut note; the hint still does nothing, n=3'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: claude-plugins-b9 2026-11-30
status_since: 2026-11-30
topics:
- repl
- redirect
- measurement
---

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>

Haiku subagents, tasks X4 (every .md under docs/boxes with "subagent": files, three boxes, lines) and X6 (X4 plus the git history of register.ts: commits, lines inserted, two largest commits), control arm and hint arm, n=3 per cell, 2026-11-30. "Before" (batch V, 03:24) ran with the cut-note fix 28210ed5; "after" (batch U, 03:40) ran after 64549bed and 630e0397: a REPL script's shell call is run in a process of its own (bash -c) and gets the whole output, and the call goes through run_command only where the session's rules do not allow it. The batches are not randomized against each other.

| cell | scripts before -> after | input tokens, K, before -> after | results with a cut note per run, before -> after |
|---|---|---|---|
| X4 control | 7, 7, 2 -> 1, 1, 1 (mean 5.3 -> 1.0) | 408, 333, 129 -> 78, 78, 81 (mean 290 -> 79) | 5, 2, 2 -> 0, 0, 0 |
| X4 hint | 8, 3, 7 -> 2, 2, 2 (mean 6.0 -> 2.0) | 360, 179, 380 -> 123, 124, 124 (mean 306 -> 124) | 6, 3, 2 -> 0, 0, 0 |
| X6 control | 4, 5, 5 -> 2, 2, 3 (mean 4.7 -> 2.3) | 247, 297, 306 -> 135, 126, 130 (mean 283 -> 130) | 3, 4, 4 -> 0, 0, 0 |
| X6 hint | 3, 7, 5 -> 1, 1, 2 (mean 5.0 -> 1.3) | 197, 333, 285 -> 79, 79, 126 (mean 272 -> 95) | 4, 2, 2 -> 0, 0, 0 |

- Every "after" cell lies below the matching "before" cell, in scripts and in tokens, and no run saw a cut note (12 of 12 runs had one before). A run now reads the 241 files in one script of about 242 nested calls, in about 30 seconds.
- The hint does nothing: on X4 the control costs 79K and the hint 124K, on X6 the control 130K and the hint 95K, opposite directions.
- Correctness: X4 6 of 6 after and 6 of 6 before. X6 4 of 6 after and 5 of 6 before. Both wrong answers after come from the task's merge commit (5bc39bf3), as in the earlier batch: one run counted 858 lines (the merge's 2 lines included), one counted 20 commits (the merge left out). None comes from a cut output. The wrong answer before (files 6) came from a cut file list.
- Live, after the reload: ls /nonexistent-dir-xyz gives exit 2 with the real message, printf then exit 3 gives exit 3 and "a\nb\n", git ls-tree -r gives 1957 lines and 113902 characters, git show of the file that mentions pending_ack gives exit 0. A pipe (ls | wc -l) went through run_command.

Limit: the engine replays a Bash call at $.process.run only where its rules allow the call. Here the git commands of the tasks were allowed. Where a session's rules allow fewer commands, those calls go through run_command and a long output is the error with the cut note again; I did not measure a session with other rules. Sonnet and other tasks are not measured.
