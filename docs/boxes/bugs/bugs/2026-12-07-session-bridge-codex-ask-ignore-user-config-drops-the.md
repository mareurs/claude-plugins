---
kind: entry
status: fixed
title: 'session-bridge Codex ask: --ignore-user-config drops the reasoning effort, so the ephemeral fork misses the source thread''s prompt cache'
closed: 2026-12-07
created: 2026-12-07
entry_kind: bug
log:
- '2026-12-07 open created codescout:3d63932f-aec4-4cb1-813a-22f5ef9f7886'
- '2026-12-07 open -> fixed codescout:3d63932f-aec4-4cb1-813a-22f5ef9f7886'
status_since: 2026-12-07
---

**Summary:** every `ask_session` to a Codex thread pays the whole thread as uncached input, although Codex already keeps the source's cache routing for ephemeral forks. The bridge's `--ignore-user-config` drops the user config's `model_reasoning_effort`, the fork runs with a different effort, and the cache does not match. The target's account pays the difference.

**Symptom:** fork of a thread whose last request read 58,752 cached: `codex exec --ephemeral fork` alone read 63,616 of 69,369 from cache; the bridge's exact command read 22,144 of 71,140.

**Reproduction:** at claude-plugins 6d8958e4, codex-cli 0.172.0, gpt-6.2-sol, user config effort high: run the argv of `session-bridge/mcp-server/src/codex_process.rs` (L170-273) with and without `-c model_reasoning_effort="high"` on a thread with a warm cache; compare the fork's own cached_input (cumulative total minus the source's).

**Root cause:** `codex_process.rs:176` passes `--ignore-user-config` and nothing sets the effort (only `--model` when the caller names one, L234). Codex keeps the parent's prompt_cache_key for an ephemeral root fork (codex-rs/core/src/session/session.rs:898-912, #44862), so the key is not the cause. Measured 2026-12-07 by a single-flag sweep: only `--ignore-user-config` breaks the hit (X1 22,144); adding `-c model_reasoning_effort="high"` restores it (X4 63,616; bridge shape X5 63,616 of 71,140). That the cache splits by effort is an inference from X4/X5, not seen on the wire.

**Evidence:** sweep table in the overseer session of 2026-12-07 (E1-E6, X1-X5); scratch files in the session scratchpad codex-cache/.

**Fix:** pass the source thread's model and reasoning effort explicitly (read them from the source rollout's last turn context), keeping `--ignore-user-config`.

**Tests added:** `session-bridge/mcp-server/tests/codex_process.rs`, six argv tests through a fake codex (`fork_takes_the_source_threads_model_and_effort_when_no_model_is_named` and the five after it); 10 mutants of the change, all killed.

**Resume:** done. The fix reads `model` and `reasoning_effort` from the thread's row in `state_5.sqlite` (openai provider only), not from the rollout.

## Fix provenance

- **SHA:** e0141459 (main)
- **patch-id:** d256ca3bfae3271106e6534e0aadd5d8abbeea6c

## Closed

Fixed in e0141459: the fork takes the source thread's model and reasoning effort from state_5.sqlite; 6 argv tests, 10 mutants killed.
