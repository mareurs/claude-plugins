---
kind: entry
status: fixed-verified
title: 'session-bridge: the first agy-wait of an agy conversation fails in agy''s sandbox and costs a second call'
closed: 2026-12-28
created: 2026-12-28
entry_kind: friction
log:
- '2026-12-28 inbox created codescout:b43d61ae-e31a-41d4-b5f1-478c3e05eb48'
- '2026-12-28 inbox -> fixed-verified codescout:b43d61ae-e31a-41d4-b5f1-478c3e05eb48'
status_since: 2026-12-28
---

**What happened:** at the start of a new agy 1.6.4 conversation the model runs `session-bridge agy-wait <conversation id>` as its text asks. The first call ends with `unable to open database file: ~/.local/state/session-bridge/notices.db`, `Error code 14`, and the model runs the command a second time, which works.

**Seen:** in two fresh conversations on 2026-12-28, both times. 7 of 16 local agy transcripts that name `agy-wait` hold the same error.

**Cost:** one failed call and one more model turn at each start.

**Cause:** the first call runs inside agy's sandbox. In both conversations the second call differs only by `BypassSandbox: true`.

**Fix:** name `BypassSandbox: true` in the text that asks for the wait.

## Closed

Fixed in 8f5b598e: the request names `BypassSandbox true`. agy's sandbox (on in Auto mode, 1.6.4) does not mount `~/.local/state`, so the store is not there; the call must run outside it. Seen on a real agy after the fix: one call, no error, and a peer message woke the conversation. Found on the way and fixed in fcce26e3: in a sandbox that shows the folder read-only (Codex), the store did not open when no other connection kept its `-wal` file alive.
