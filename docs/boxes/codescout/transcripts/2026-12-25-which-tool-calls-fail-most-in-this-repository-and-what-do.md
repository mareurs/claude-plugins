---
kind: entry
status: open
title: Which tool calls fail most in this repository, and what do they cost
created: 2026-12-25
entry_kind: run
log:
- '2026-12-25 open created codescout:43a23936-25e7-4fd2-b484-f11544bf98da'
status_since: 2026-12-25
---

**Question:** which tool calls fail most in 7 days, and what do the failures cost?

**Command:** `codescout box codescout/transcripts errors --top 45`, and a one-off script over `tx` that joins each call to its message (`tx.records`) to count lost turns.

**Numbers:** 3,407 calls, 1,907 model messages. `tool_error` 7, `refused` 17, `timeout` 14 (together 1.1% of the calls), `exit` 90 (2.6%). Lost turns (every call of the message failed, `exit` left out): 17 messages (0.9%), 12,156 of 2,028,008 output tokens, 3.0 of 326.6 million cache-read tokens. Another 42 messages (2.2%) are lost only when `exit` counts as a failure. The most frequent refusal is the unquoted heredoc: 6 of 17, in 5 sessions.

**Scope:** Claude Code, 6 profiles, this repository and 2 other worktrees, since 7d, read on 2026-12-25 about 20:35 UTC. Activity falls on 4 days (12-19, 12-23, 12-24, 12-25); other repositories have calls on every day, so the reader did not miss the gap. Sessions that ran in another repository and changed this one are not counted.

**Trap:** lost turns are a lower bound: the turn that repeats a failed call is not in them. The sum of the time limits of the 14 timeouts (2,131 s) is not the time waited: the client moves a call to the background after 120 s.
