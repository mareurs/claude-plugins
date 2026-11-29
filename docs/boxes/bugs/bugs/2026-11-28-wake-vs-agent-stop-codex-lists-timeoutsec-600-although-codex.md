---
kind: entry
status: fixed
title: 'wake-vs-agent-stop: Codex lists timeoutSec 600 although codex-hooks.json sets timeoutSec 1800'
closed: 2026-11-29
created: 2026-11-28
entry_kind: bug
log:
- '2026-11-28 open created codescout:9cdd7e7e-6106-4e24-ae0b-afe592be19bb'
- '2026-11-29 open -> fixed codescout:anonymous'
status_since: 2026-11-29
---

**Observed (2026-11-28, codex-cli 0.172.0, app-server `hooks/list` on a scratch CODEX_HOME, before and after the manifest split of the tool-call-mods work):** the Stop hook `wake-vs-agent-stop.mjs` is listed with a timeout of 600 s, while `codescout-companion/hooks/hooks.json` (now `codex-hooks.json`) sets `"timeoutSec": 1800` on it. Codex's handler schema names the field `timeout` (`#[serde(rename = "timeout")] timeout_sec`) in `codex-rs/config/src/hook_config.rs`, with `timeoutSec` not listed as an alias for the command handler, so the 1800 appears not to be read. Claude Code uses `timeout` too.

## Fix provenance

- **SHA:** a52a2eee381ecd9c79ad9aefe1c0ce1b4c0c897c (master)
- **patch-id:** 385fa63d9b9154fd0ac23a5460f05b4536ddfbfd

## Closed

Codex 0.172.0 reported `timeoutSec: 600` through `hooks/list` after installing the original plugin from a local marketplace into a temporary profile. The same probe reported `timeoutSec: 1800` after both command-hook manifests switched to the accepted `timeout` key. The hook's internal hold cap is 1780 seconds.

The regression in `tests/test-manifest-split.sh:57` failed on both original manifests and passed after the change. The Stop hook, registration and OpenCode adapter tests passed. The manifest coverage checker still reports the same VS Code alias failures as a clean export of the base commit. See [[2026-11-29-manifest-split-coverage-check-requires-vs-code-tool-aliases]].
