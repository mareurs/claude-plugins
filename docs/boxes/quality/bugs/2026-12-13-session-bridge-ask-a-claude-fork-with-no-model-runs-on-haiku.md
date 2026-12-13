---
kind: entry
status: fixed
title: 'session-bridge ask: a Claude fork with no model runs on haiku, so it misses the parent''s prompt cache and pays the whole context'
closed: 2026-12-13
created: 2026-12-13
entry_kind: bug
log:
- '2026-12-13 open created codescout:2cf78296-eb3e-4fb3-bfcd-e2faa2606c01'
- '2026-12-13 open -> fixed codescout:6f6cdb67-a7e2-4509-8883-5e7d2cb9fefb'
severity: high
status_since: 2026-12-13
---

**Severity high:** every Claude fork that names no model runs on haiku, so it cannot read the parent's prompt cache and pays the whole context as a cache write. The parent's cache is per model.

**Where (OBSERVED 2026-12-13, read in the code):**

- `session-bridge/mcp-server/src/tools.rs:145`: `args.model.as_deref().unwrap_or("haiku")`. The MCP tool `ask_session` and `session-bridge operator ask` without `model` both end here (`main.rs:105`: "the model is the caller's, or the tool's default").
- `ask.rs:97` `fork_argv` always passes `--model <model>`.
- The tool description and `tools.rs:36` say "Claude defaults to haiku".

**Measured (OBSERVED 2026-12-13 19:28 UTC):** an `ask_session` from session 2cf78296 to 3bf3a555 (parent on `claude-opus-5-5`, read from its transcript) with `model: "sonnet"`: `cache_read_tokens` 0, `cache_write_tokens` 95,308, 0.389 USD. The default (haiku) path has the same shape: any model other than the parent's misses the cache. This undoes the cache fix of `fork_argv` (permission mode in place of `--tools`), whose spike ran with `--model` equal to the parent's model.

**Expected (the operator, 2026-12-13):** a fork names no model. It carries only the ask and runs on the parent's own model. The `model` parameter of a Claude ask goes away. Codex and OpenCode already use the target's model.

**Fix to verify, not verified:** whether `claude -p --resume <id> --fork-session` with no `--model` keeps the session's model or takes the account default. If it takes the default, the bridge reads the parent's model from the last assistant line (`message.model`) of the transcript and passes that.

**Callers to change with it:** overseer `src/session-actions.ts` `askSession(key, text, model?)` and `src/fury/fork.ts` `forkOf` pass a model. Fury passes the session's own model and refuses the fork when it is unknown (`src/fury/live.ts:505`, `:607`, `:747`), so Fury is correct today; the investigator's `ask_session` and every peer ask are not.

## Closed

Fixed in 4fec2471. Verified 2026-12-13: claude --resume --fork-session with no --model runs on the session's own model (haiku parent, haiku fork, sonnet account default). fork_argv no longer passes --model; ask_session ignores model for a Claude target. Callers (overseer askSession, fury forkOf) may keep passing a model; it is ignored.
