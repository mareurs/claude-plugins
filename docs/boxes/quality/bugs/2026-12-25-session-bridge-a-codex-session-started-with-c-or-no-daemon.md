---
kind: entry
status: fixed
title: 'session-bridge: a Codex session started with -c (or --no-daemon) hosts its own thread, and the bridge does not see it'
closed: 2026-12-25
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
- '2026-12-25 open -> fixed codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
severity: medium
status_since: 2026-12-25
---

**What happens:** `codex -c key=value …` runs its thread inside the TUI process, not in the shared app-server daemon. `discover_codex` (`session-bridge/mcp-server/src/codex.rs`) keeps only processes whose argv holds `app-server`, so the thread is missing from `list_sessions`, and `send_message` answers "no live session matches".

**Measured 2026-12-25, codex-cli 0.179.0:** `codex -m … -c model_reasoning_effort=low` held its own rollout and `thread-writer-locks/<id>.lock` open; the bridge did not list it. `codex -m …` and `codex -m … -a never -s read-only` went to the daemon. `--no-daemon` is documented to do the same as `-c`; not run.

**Not only sending:** `codex_hook::output` also looks the thread up with `discover_codex` and returns nothing when it is absent, so such a session should get no notices at all (read in the code, not run).

**Sending would work:** `codex queue --thread <id>` started a turn in that idle self-hosted thread at once.

**Fix idea:** accept any `codex` process that holds a rollout open, or the writer lock, and keep the `SESSION_BRIDGE_CHILD` exclusion for ask forks.

## Closed

Fixed in fb3eb1d2: discover_codex also takes a codex process that is not headless and holds a rollout open. Live 2026-12-25: a thread started with -c was listed, a notice started a turn in it, and its prompt hook delivered a stored notice.
