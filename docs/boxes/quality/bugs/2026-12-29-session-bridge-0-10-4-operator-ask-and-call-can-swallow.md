---
kind: entry
status: open
title: 'session-bridge 0.10.4: operator ask and call can swallow SIGTERM while they print the result or the error'
created: 2026-12-29
entry_kind: bug
log:
- '2026-12-29 open created codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
severity: medium
status_since: 2026-12-29
---

Found 2026-12-29 by an Opus review of 8a89a1d5 (released in 0.10.4, pushed to `experiments-micurs`). Paths: `session-bridge/mcp-server/src/main.rs`, the arms `Command::Call` and `Command::Operator`.

1. **A blocked print (regression for `operator`).** The signal handlers stay installed after `until_signal` returns, and `println!` blocks when nobody reads a full pipe. Run: `operator ask`, a 200 KB answer, stdout not read: alive 3 s after SIGTERM, SIGINT and SIGHUP; the binary before 8a89a1d5 died from SIGTERM. `call` has the same code; not run.
2. **No reader on stderr, stdin open (regression for `operator`).** Run: alive 4 s after SIGTERM. Likely cause: `eprintln!` panics on EPIPE, then the runtime waits for the stdin thread. `serve` has the same `eprintln!`; not run.
3. **`nohup` (low).** SIGHUP now ends a process that started with SIGHUP ignored. Claude Code 2.1.358 gives its MCP servers the default action (measured with a probe server), so only a hand-started `nohup session-bridge operator ask` is affected.
4. **Test gap.** No test covers the non-blocking read of stdin in `operator` and `call`.

**Not affected:** `serve` under Claude Code; `call` and `operator` that wait for an answer or for stdin.

**Fix for 1 and 2, tried by the reviewer, not committed:** write and flush the result with `tokio::io::stdout()` inside the future that `until_signal` races, and use `diag::note` in place of `eprintln!`. `ask_cancel`, `opencode_caller` and `cli_codex` passed with it.
**Next step:** that fix; for 3, no SIGHUP handler when the signal is ignored at the start; for 4, a case in `tests/ask_cancel.rs` that sends SIGTERM to `operator ask` and `call` with stdin open. Then a patch release.
