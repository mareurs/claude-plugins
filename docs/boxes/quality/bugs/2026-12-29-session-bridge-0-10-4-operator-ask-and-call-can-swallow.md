---
kind: entry
status: fixed
title: 'session-bridge 0.10.4: operator ask and call can swallow SIGTERM while they print the result or the error'
closed: 2026-12-30
created: 2026-12-29
entry_kind: bug
log:
- '2026-12-29 open created codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
- '2026-12-30 open -> fixed codescout:277c7017-e194-4264-aba3-01acaa359b8c'
severity: medium
status_since: 2026-12-30
---

Found 2026-12-29 by an Opus review of 8a89a1d5 (released in 0.10.4, pushed to `experiments-micurs`). Paths: `session-bridge/mcp-server/src/main.rs`, the arms `Command::Call` and `Command::Operator`.

1. **A blocked print (regression for `operator`).** The signal handlers stay installed after `until_signal` returns, and `println!` blocks when nobody reads a full pipe. Run: `operator ask`, a 200 KB answer, stdout not read: alive 3 s after SIGTERM, SIGINT and SIGHUP; the binary before 8a89a1d5 died from SIGTERM. `call` has the same code; not run.
2. **No reader on stderr, stdin open (regression for `operator`).** Run: alive 4 s after SIGTERM. Likely cause: `eprintln!` panics on EPIPE, then the runtime waits for the stdin thread. `serve` has the same `eprintln!`; not run.
3. **`nohup` (low).** SIGHUP now ends a process that started with SIGHUP ignored. Claude Code 2.1.358 gives its MCP servers the default action (measured with a probe server), so only a hand-started `nohup session-bridge operator ask` is affected.
4. **Test gap.** No test covers the non-blocking read of stdin in `operator` and `call`.

**Not affected:** `serve` under Claude Code; `call` and `operator` that wait for an answer or for stdin.

**Fix for 1 and 2, tried by the reviewer, not committed:** write and flush the result with `tokio::io::stdout()` inside the future that `until_signal` races, and use `diag::note` in place of `eprintln!`. `ask_cancel`, `opencode_caller` and `cli_codex` passed with it.
**Next step:** that fix; for 3, no SIGHUP handler when the signal is ignored at the start; for 4, a case in `tests/ask_cancel.rs` that sends SIGTERM to `operator ask` and `call` with stdin open. Then a patch release.

## Closed

Fixed in 41c30b9b, merged into `main` (ac079836), in no release yet: the installed 0.10.4 still has the bug.

1. The print of `call` and `operator` is raced against the signals. The bug was in `call` too: seen in a run, exit after 3 s only by SIGKILL.
2. The report of the signal goes through `diag::note`, in `serve` as well, so a closed stderr starts no panic.
3. SIGHUP stays ignored when the process starts with it ignored.
4. Three tests in `tests/ask_cancel.rs`, red before the fix: stdin open with no reader on stderr (`operator ask`, `call`), a stdout that is full, and SIGHUP ignored.

Not covered: a full stderr that nobody reads still blocks the report.
