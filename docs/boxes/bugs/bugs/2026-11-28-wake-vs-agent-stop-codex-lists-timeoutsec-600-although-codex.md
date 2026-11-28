---
kind: entry
status: open
title: 'wake-vs-agent-stop: Codex lists timeoutSec 600 although codex-hooks.json sets timeoutSec 1800'
created: 2026-11-28
entry_kind: bug
log:
- '2026-11-28 open created codescout:9cdd7e7e-6106-4e24-ae0b-afe592be19bb'
status_since: 2026-11-28
---

**Observed (2026-11-28, codex-cli 0.172.0, app-server `hooks/list` on a scratch CODEX_HOME, before and after the manifest split of the tool-call-mods work):** the Stop hook `wake-vs-agent-stop.mjs` is listed with a timeout of 600 s, while `codescout-companion/hooks/hooks.json` (now `codex-hooks.json`) sets `"timeoutSec": 1800` on it. Codex's handler schema names the field `timeout` (`#[serde(rename = "timeout")] timeout_sec`) in `codex-rs/config/src/hook_config.rs`, with `timeoutSec` not listed as an alias for the command handler, so the 1800 appears not to be read. Claude Code uses `timeout` too.

**Status:** reported by a review, source read once, not fixed. Check `hook_config.rs` for an alias, then spell the field `timeout` in the Codex file if it has none, and re-approve (a hook's trust hash may cover the field).
