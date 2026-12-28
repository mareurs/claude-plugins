---
kind: entry
status: open
title: 'session-bridge: an ask that is dropped before its fork ends writes no row to asks.jsonl, so it can be paid and uncounted'
created: 2026-12-28
entry_kind: bug
log:
- '2026-12-28 open created codescout:2d43e75a-5070-4d55-8c8a-b57c1efe586a'
severity: medium
status_since: 2026-12-28
---

**Symptom:** a caller made several `ask_session` calls, its turn was cut, and afterwards nothing said whether the asks ran or what they cost. The ask log of that day holds no row from that caller.

**Cause, read in the code (session-bridge/mcp-server/src/ask.rs, `ask_with_bound`, at 97586c40):** the fork is spawned with `kill_on_drop(true)`, and `log_entry` is called on three roads only: the timeout, an output that does not parse, and the end of the fork. When the call's future is dropped before that (the client cancels the tool call), the child is killed and no row is written. When the server process itself ends, no row is written either. A fork writes the cache of the whole target session early, so most of an ask's cost may be spent by then.

**Effect:**
- a paid ask with no record: no cost, no asker, no target;
- `spent_today` reads the log, so the daily bound of an asker does not count such an ask.

**Not checked:** that a cut turn of the caller reaches the server as a dropped future, and how much a fork has spent at the moment it is killed.

**Two ways to fix, not chosen:**
1. A guard that writes a `cancelled` row (charged as a failed ask, `FAILED_ASK_CHARGE_USD`) when the future is dropped. Small, inside `ask_with_bound`. It does not cover the death of the server process.
2. A row at the start of the ask and a second row at its end, joined by an id. It covers both cases. It changes what a row of `asks.jsonl` means: `spent_today` must then count an ask once. The only readers found are `ask.rs` and `codex_process.rs`.

**First step:** a test that starts an ask against a slow fake binary, drops the call, and reads the log.
