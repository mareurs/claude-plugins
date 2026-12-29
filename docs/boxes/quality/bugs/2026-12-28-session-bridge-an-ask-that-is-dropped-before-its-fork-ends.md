---
kind: entry
status: fixed
title: 'session-bridge: an ask that is dropped before its fork ends writes no row to asks.jsonl, so it can be paid and uncounted'
closed: 2026-12-29
created: 2026-12-28
entry_kind: bug
log:
- '2026-12-28 open created codescout:2d43e75a-5070-4d55-8c8a-b57c1efe586a'
- '2026-12-29 open -> fixed codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
severity: medium
status_since: 2026-12-29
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

## Closed

Fixed by 70199a60 and 3e63312a (local `main`; the installed binary has it only after `session-bridge/scripts/build.sh`). The cause above is half right: rmcp 3.12 drops no handler at a cancel, it only marks the request's token, so a cancelled ask ran on, was paid and was logged. The missing rows came from a server process that a signal or the end of stdin stopped. **Now:** a cancelled call, SIGTERM, SIGINT and a closed stdin each kill the fork and write one `cancelled` row at the charge of a failed ask. **Tests:** `tests/ask_cancel.rs` (a process-level test per path, and one for a Codex fork), `tests/ask.rs` `a_dropped_ask_is_metered_in_the_log`. **Left:** SIGKILL of the server leaves no row. The cleanup of an OpenCode fork at the end of the server and a cancel before the fork starts have process-level tests since 401d9708.

**Read 2026-12-29 by a second session (2d43e75a), not the one that fixed it:** the diff of 70199a60 and 3e63312a read whole. `cargo test --no-fail-fast` alone: 49 targets, 607 passed, 0 failed (`tests/ask.rs` 36, `tests/ask_cancel.rs` 4). The binary in `~/.cargo/bin` is of 09:14 and holds the new refusal text; a server that already runs keeps the old code until its session restarts. No reader of `asks.jsonl` outside `ask.rs` was found in the umbrella, and the `cancelled` row has the shape of a `timeout` row, so `spent_today` counts it unchanged. **Also left:** a cancelled Codex ask leaves no row: `codex-asks.jsonl` gets a row at success only (`codex_process.rs`), with no cost. The Claude fork is ended by `kill_on_drop`, its own process only; a Codex fork by its process group. Not checked: what a killed Claude fork leaves running.
