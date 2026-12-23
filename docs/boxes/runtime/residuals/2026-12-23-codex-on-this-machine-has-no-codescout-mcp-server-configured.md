---
kind: entry
status: done
title: Codex on this machine has no codescout MCP server configured
closed: 2026-12-23
created: 2026-12-23
entry_kind: residual
log:
- '2026-12-23 open created codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
- '2026-12-23 edited:title codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
- '2026-12-23 open -> done codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
source: Codex plugin reinstall, 2026-12-23
status_since: 2026-12-23
topics:
- plugins
---

**What is open:** after the reinstall of 2026-12-23, `~/.codex/config.toml` holds the marketplace `sdd-misc-plugins` and four plugins, and no `[mcp_servers]` section (read by its section headers). `codex mcp add codescout -- codescout start` was not run. `sync-codex.py` also reported the hooks of buddy, codescout-companion and session-bridge as never approved, so Codex runs none of them until the operator approves them in `/hooks`.

**Hooks (2026-12-23):** approved by the operator; `sync-codex.py --check` reads 4, 20 and 3 hooks trusted, 0 to review. Only the MCP server is open: `codex mcp list` shows `session-bridge` alone.

**Done when:** `codex mcp list` shows `codescout`, or the operator decides that Codex does not need them.

**From:** the profile parity repair ([[2026-12-23-check-profile-parity-sh-fails-with-25-problems-three]])

## Closed

2026-12-23: server added with `codex mcp add codescout -- ~/.cargo/bin/codescout start`; `codex mcp list` shows codescout and session-bridge; hooks approved earlier the same day. Not tried in a new Codex session.
