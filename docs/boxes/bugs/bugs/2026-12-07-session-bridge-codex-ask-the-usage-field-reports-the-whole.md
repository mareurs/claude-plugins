---
kind: entry
status: open
title: 'session-bridge Codex ask: the usage field reports the whole thread''s cumulative tokens, not the fork''s own turn'
created: 2026-12-07
entry_kind: bug
log:
- '2026-12-07 open created codescout:3d63932f-aec4-4cb1-813a-22f5ef9f7886'
- '2026-12-08 edited:severity codescout:7e1e8036-5985-4b9b-8ddd-1812f9cf971c'
severity: medium
status_since: 2026-12-07
---

**Summary:** `ask_session` to a Codex thread returns a `usage` object that sums every turn of the source thread plus the fork's turn. A caller who reads it as the cost of the ask overcounts by the size of the source's history times its turn count.

**Symptom:** a fork of a thread with two prior turns of ~58.9k input each: `turn.completed` `"usage":{"input_tokens":176625,"cached_input_tokens":89216,...}`, while the fork's own request had 58,900 input (rollout `last_token_usage`). 176,625 = 58,850 + 58,875 + 58,900.

**Reproduction:** at claude-plugins 6d8958e4: `codex exec --json ... fork <id> <question>` on a thread with N turns; compare `turn.completed.usage` with the fork rollout's `last_token_usage`.

**Root cause:** `session-bridge/mcp-server/src/codex_process.rs` `parse_answer` (L111-156) copies `turn.completed.usage` verbatim; for a fork, codex exec reports the thread's cumulative totals, source turns included. Measured 2026-12-07 by a cache spike (codex-cli 0.172.0, gpt-6.2-sol).

**Evidence:** four fork runs reported 176,625 / 187,917 / 184,079 / 195,371 input for requests of 58.9k-66.4k; a fresh thread (no fork) reported 58,850, equal to its request.

**Fix:** report the fork's own turn: subtract the source's cumulative totals, or read the last token_count of the fork, or drop `usage` and say so.

**Tests added:** none yet.

**Resume:** pick the fix; add a parse test with a fork's turn.completed.
