---
kind: entry
status: mitigated
title: 'run_command: an unknown @cmd_* handle returns ''not found'' instead of the closest live handle'
closed: 2026-12-19
created: 2026-11-29
entry_kind: bug
log:
- '2026-11-29 open created codescout:anonymous'
- '2026-12-08 edited:severity codescout:7e1e8036-5985-4b9b-8ddd-1812f9cf971c'
- '2026-12-19 open -> mitigated codescout:anonymous'
severity: low
status_since: 2026-12-19
---

**Observed (2026-11-29, VS Code Copilot session):** a command referenced `@cmd_26bd3cff` while the producing call had returned `@cmd_26bd3d00` (one hex step apart). Codescout answers `buffer reference not found` for an unknown handle and names no candidate, so the agent has to re-list or re-run the producer. In that session the bad-handle call was refused upstream before it reached Codescout, which cost further turns.

**Expected:** an unknown `@cmd_*` / `@ack_*` / `@file_*` handle resolves by heuristic to the nearest live handle, and the reply says in one line what was understood (Iron Law 6, lenient). Suggested order:
1. Edit distance 1 or a transposed or mistyped hex digit, with exactly one live handle in range: use it and say `@cmd_26bd3cff not found; used @cmd_26bd3d00`.
2. Several candidates, or a different prefix kind: refuse, and list the 3 nearest live handles with a one-line preview each, so the fix takes one call.
3. No candidate within range: keep today's error and add the most recent live handle.

Guard: apply the auto-resolve to read-only consumers (`grep`, `sed`, `read_file`). A write or a destructive command with a guessed handle should refuse and name the candidate.

**Reproduction:** run a command that returns a `@cmd_*` ref, then `grep x @cmd_<same id with the last digit changed>` through `run_command`; the reply is `buffer reference not found`.

**Not this bug:** the liveness matcher ignores VS Code tool names `codescout-run_command` and `codescout/run_command`, so the redirect breaker never clears; file it separately in this box.

## Now

2026-12-15: step 3 of Expected is built, not merged. The refusal names the closest live handle (at most 2 hex digits off, one candidate) and never auto-resolves. Codescout branch fix/doc-create-key-suffix-and-handle-hint, commit 45df53faa, gate green. Auto-resolve for read-only consumers is not built: resolve_refs does not know the command.

## Closed

Codescout 45df53faa is merged in upstream 89121f28c. Verified on 2026-12-19 through the running MCP transport. The refusal for @cmd_8cb35bf1 included the live handle @cmd_8cb35ba1, and retrying with that handle returned the expected fixture row. The original call still refused the unknown reference, so automated substitution is outside this mitigation.
