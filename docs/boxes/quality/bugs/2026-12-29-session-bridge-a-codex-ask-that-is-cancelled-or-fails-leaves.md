---
kind: entry
status: fixed
title: 'session-bridge: a Codex ask that is cancelled or fails leaves no row; codex-asks.jsonl gets a row at success only'
closed: 2026-12-29
created: 2026-12-29
entry_kind: bug
log:
- '2026-12-29 open created codescout:2d43e75a-5070-4d55-8c8a-b57c1efe586a'
- '2026-12-29 open -> fixed codescout:f0c65e78-2121-4078-ae91-2c891d4c5fc0'
severity: low
status_since: 2026-12-29
---

**Seen in the code (2026-12-29, `session-bridge/mcp-server/src/codex_process.rs`, the end of the ask):** the row of `codex-asks.jsonl` is written after the answer is parsed and the fork is checked. A timeout, a failed fork, a cancelled call and a server that ends write nothing. The Claude road writes a row on each of those since 70199a60 (`AskMeter` in `ask.rs`).

**Effect:** the log cannot say how many Codex asks ran, only how many answered. No money is miscounted: a Codex row holds `cost_usd: null`, and no daily bound reads this file.

**Fix, not made:** the same guard as `AskMeter`, with an `error` field. Decide first whether a failed Codex ask needs a row at all while no reader counts them.

related: quality/bugs/2026-12-28-session-bridge-an-ask-that-is-dropped-before-its-fork-ends

## Closed

Fixed in d4a3d335 (local `main`). One guard, `AskRow` in `codex_process.rs`, writes the row when the ask is dropped, so an answer, a failure, a timeout, a cancelled call and the end of the server each leave one row with `ok` and, without an answer, `error` (a fixed word). Decided for the row although no reader counts them: the README promises a record of every ask, and one place to write is simpler than two. Tests: `tests/codex_process.rs` `a_failed_or_dropped_ask_leaves_one_row_with_its_error` (6 cases), `tests/ask_cancel.rs` `a_server_stopped_by_a_signal_stops_a_codex_fork_and_logs_it`. Reviewed by a second agent; its findings are in the commit.
