---
kind: entry
status: fixed
title: 'Codex: detect.mjs reads no config.toml, so for a user with codescout only in Codex every guard is silent'
claimed_by: a703132e-7c6c-4bb0-a792-a09ab1016d6e
closed: 2026-12-28
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-28 open -> taken codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-28 edited:claimed_by codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-28 taken -> fixed codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: medium
status_since: 2026-12-28
---

**Seen (run):** a home with `[mcp_servers.codescout]` in `$CODEX_HOME/config.toml` and no codescout in a Claude Code file: `pre-tool-guard.mjs` says nothing on the recorded `apply_patch`. With codescout in `.claude.json` it denies it.

**Cause:** `codescout-companion/hooks/detect.mjs`, `hooks/core/lib-core.mjs` and `scripts/detect.py` look for the server in Claude Code files and `.mcp.json` only. HAS_CODESCOUT is then false for each hook that asks: the guards, the guidance of a subagent, explore-inject.

**Effect:** none for a user who has codescout in both hosts.

**Fix, not started:** in a Codex host read the `mcp_servers` table names of `$CODEX_HOME/config.toml` in the three detectors, which must give the same output (`detect.test.sh`).

## Closed

Fixed in `6522391d`, released locally in companion 1.30.6 (2026-12-28), not pushed. The copy that Codex reads was run with the recorded `apply_patch`: refused under `codex`, silent under `claude`. Checked in the real Codex 0.180.0 (`codex_exec` of `scripts/codex_payloads.py`, a scripted model, codescout in `config.toml` only, the same `apply_patch`): with the hooks of 1.30.5 the file is changed, with the installed 1.30.6 it is not and the model gets the reason.
- `hooks/core/codex-config.mjs` reads the MCP servers of `$CODEX_HOME/config.toml`; `detect.mjs` and `core/lib-core.mjs` use it in a Codex session only. Its answers were compared with `codex mcp list --json` (0.180.0) for ten forms and for the real file of this machine.
- `scripts/detect.py` was not changed: no hook runs it, only tests.
- Test: `core/codex-config.test.mjs`, with the recorded `apply_patch` under a host process named `codex`; the same call under `claude` stays silent.

Not covered: a server that a Codex plugin brings, a project `.codex/config.toml`, a `-c` override, and Codex outside Linux, where the hooks do not recognise a Codex process.
