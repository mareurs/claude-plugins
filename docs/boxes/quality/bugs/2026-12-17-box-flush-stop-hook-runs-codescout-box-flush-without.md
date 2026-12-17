---
kind: entry
status: open
title: box-flush-stop hook runs codescout box flush without CODESCOUT_CALLER=hook, so usage.db counts it as an agent's call
created: 2026-12-17
entry_kind: bug
log:
- '2026-12-17 open created codescout:e1dd37b5-77f2-4694-a0b3-9144d865d192'
severity: low
status_since: 2026-12-17
---

**Summary:** `flushRoot` in `codescout-companion/hooks/box-flush-stop.mjs` spawns `codescout box flush` with an env that sets `CLAUDE_CODE_SESSION_ID` but not `CODESCOUT_CALLER`. `lib.mjs` and `miner-guidance.mjs` set `CODESCOUT_CALLER: 'hook'` for their calls.

**Symptom:** the rows carry a session and no `caller`, so a reader of `usage.db` cannot tell them from an agent's own box calls. Read 2026-12-17: the codescout journal holds 388 `flush` rows with a session and no caller, and 0 with `caller=hook`. Some may be typed by agents; that was not traced.

**Expected:** every codescout call made by a hook carries `CODESCOUT_CALLER=hook`.

**Fix:** add `CODESCOUT_CALLER: 'hook'` to the `env` of that `spawn`, and check the other hooks for a direct spawn that skips `lib.mjs`.
