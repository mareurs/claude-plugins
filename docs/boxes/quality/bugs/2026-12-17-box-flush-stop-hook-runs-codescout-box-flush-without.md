---
kind: entry
status: fixed
title: box-flush-stop hook runs codescout box flush without CODESCOUT_CALLER=hook, so usage.db counts it as an agent's call
closed: 2026-12-18
created: 2026-12-17
entry_kind: bug
log:
- '2026-12-17 open created codescout:e1dd37b5-77f2-4694-a0b3-9144d865d192'
- '2026-12-18 open -> fixed codescout:anonymous'
severity: low
status_since: 2026-12-18
---

**Summary:** `flushRoot` in `codescout-companion/hooks/box-flush-stop.mjs` spawns `codescout box flush` with an env that sets `CLAUDE_CODE_SESSION_ID` but not `CODESCOUT_CALLER`. `lib.mjs` and `miner-guidance.mjs` set `CODESCOUT_CALLER: 'hook'` for their calls.

**Symptom:** the rows carry a session and no `caller`, so a reader of `usage.db` cannot tell them from an agent's own box calls. Read 2026-12-17: the codescout journal holds 388 `flush` rows with a session and no caller, and 0 with `caller=hook`. Some may be typed by agents; that was not traced.

**Expected:** every codescout call made by a hook carries `CODESCOUT_CALLER=hook`.

**Root cause:** `flushRoot` set the child's session ID but inherited its caller. The Codescout `box` command reads that caller from `CODESCOUT_CALLER` when it builds the usage row.

**Fix:** `codescout-companion/hooks/box-flush-stop.mjs` now sets `CODESCOUT_CALLER: 'hook'` on the child process.

**Verification (2026-12-18, local checkout):** `bash codescout-companion/hooks/box-flush-stop.test.sh` runs the hook against a fake executable that records both fields. Before the fix it observed `SID:sess-a` and `CALLER:agent`; afterward it observed the same session and `CALLER:hook`. The suite finished with 39 passing checks and zero failures. An end-to-end check also ran the old and new hooks against the installed Codescout binary in separate disposable Git repositories. The `call:box` row with `input_json.verb = flush` retained the same session ID in both runs. `input_json.caller` was absent before the fix and `hook` afterward.

## Fix provenance

- **SHA:** 5f1687e060ac6cdd3a1d7c8ee9049ed60e7b8dd6 (main)
- **patch-id:** ab93e70bd7424e9c52ca015c810b349103b9e3eb
