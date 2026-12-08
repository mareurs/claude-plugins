---
kind: entry
status: fixed
title: 'session-bridge Codex ask: the usage field reports the whole thread''s cumulative tokens, not the fork''s own turn'
closed: 2026-12-08
created: 2026-12-07
entry_kind: bug
log:
- '2026-12-07 open created codescout:3d63932f-aec4-4cb1-813a-22f5ef9f7886'
- '2026-12-08 edited:severity codescout:7e1e8036-5985-4b9b-8ddd-1812f9cf971c'
- '2026-12-08 open -> fixed codescout:anonymous'
severity: medium
status_since: 2026-12-08
---

**Summary:** `ask_session` to a Codex thread returns a `usage` object that sums every turn of the source thread plus the fork's turn. A caller who reads it as the cost of the ask overcounts by the size of the source's history times its turn count.

**Symptom:** a fork of a thread with two prior turns of ~58.9k input each: `turn.completed` `"usage":{"input_tokens":176625,"cached_input_tokens":89216,...}`, while the fork's own request had 58,900 input (rollout `last_token_usage`). 176,625 = 58,850 + 58,875 + 58,900.

**Reproduction:** at claude-plugins 6d8958e4: `codex exec --json ... fork <id> <question>` on a thread with N turns; compare `turn.completed.usage` with the fork rollout's `last_token_usage`.

**Root cause:** `session-bridge/mcp-server/src/codex_process.rs` `parse_answer` (L111-156) copies `turn.completed.usage` verbatim; for a fork, codex exec reports the thread's cumulative totals, source turns included. Measured 2026-12-07 by a cache spike (codex-cli 0.172.0, gpt-6.2-sol).

**Evidence:** four fork runs reported 176,625 / 187,917 / 184,079 / 195,371 input for requests of 58.9k-66.4k; a fresh thread (no fork) reported 58,850, equal to its request.

**Fix:** report the fork's own turn: subtract the source's cumulative totals, or read the last token_count of the fork, or drop `usage` and say so.

**Resolution:** The Codex ask response and its accounting log emit `usage: null` for ephemeral forks. The CLI's cumulative total cannot serve as per-ask usage.

**Regression test:** `session-bridge/mcp-server/tests/codex_process.rs`, `fork_is_ephemeral_read_only_no_hooks_or_plugins_with_literal_arguments`, feeds the cumulative counter to the bridge and asserts that both serialized usage fields are null. It failed before the fix and passed afterward.

## Fix provenance

- **SHA:** d5e63ce780a3fd5c8615a415d446ef6b63ea51d9 (main)
- **patch-id:** a2da6b1ef1a47cbf93fcc25fbb70a2c3c287bb84

## Closed

Codex asks now report unavailable per-ask token usage as null in both the response and accounting log. The regression test and full session-bridge Rust suite passed.
