---
kind: entry
status: open
title: 'Codex: detect.mjs reads no config.toml, so for a user with codescout only in Codex every guard is silent'
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: medium
status_since: 2026-12-27
---

**Seen (run):** a home with `[mcp_servers.codescout]` in `$CODEX_HOME/config.toml` and no codescout in a Claude Code file: `pre-tool-guard.mjs` says nothing on the recorded `apply_patch`. With codescout in `.claude.json` it denies it.

**Cause:** `codescout-companion/hooks/detect.mjs`, `hooks/core/lib-core.mjs` and `scripts/detect.py` look for the server in Claude Code files and `.mcp.json` only. HAS_CODESCOUT is then false for each hook that asks: the guards, the guidance of a subagent, explore-inject.

**Effect:** none for a user who has codescout in both hosts.

**Fix, not started:** in a Codex host read the `mcp_servers` table names of `$CODEX_HOME/config.toml` in the three detectors, which must give the same output (`detect.test.sh`).
