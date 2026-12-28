---
kind: entry
status: inbox
title: 'session-bridge: the first agy-wait of an agy conversation fails in agy''s sandbox and costs a second call'
created: 2026-12-28
entry_kind: friction
log:
- '2026-12-28 inbox created codescout:b43d61ae-e31a-41d4-b5f1-478c3e05eb48'
status_since: 2026-12-28
---

**What happened:** at the start of a new agy 1.6.4 conversation the model runs `session-bridge agy-wait <conversation id>` as its text asks. The first call ends with `unable to open database file: ~/.local/state/session-bridge/notices.db`, `Error code 14`, and the model runs the command a second time, which works.

**Seen:** in two fresh conversations on 2026-12-28, both times. 7 of 16 local agy transcripts that name `agy-wait` hold the same error.

**Cost:** one failed call and one more model turn at each start.

**Likely cause (not proven):** the first call runs inside agy's sandbox, which cannot write the state folder.

**First step:** compare the arguments of the first and the second call in a transcript; if the second sets `BypassSandbox`, name that in the text that asks for the wait.
