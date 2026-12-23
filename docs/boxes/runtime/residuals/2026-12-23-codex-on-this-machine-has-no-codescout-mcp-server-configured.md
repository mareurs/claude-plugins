---
kind: entry
status: open
title: Codex on this machine has no codescout MCP server configured, and the reinstalled plugin hooks wait for approval
created: 2026-12-23
entry_kind: residual
log:
- '2026-12-23 open created codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
source: Codex plugin reinstall, 2026-12-23
status_since: 2026-12-23
topics:
- plugins
---

**What is open:** after the reinstall of 2026-12-23, `~/.codex/config.toml` holds the marketplace `sdd-misc-plugins` and four plugins, and no `[mcp_servers]` section (read by its section headers). `codex mcp add codescout -- codescout start` was not run. `sync-codex.py` also reported the hooks of buddy, codescout-companion and session-bridge as never approved, so Codex runs none of them until the operator approves them in `/hooks`.

**Done when:** `codex mcp list` shows `codescout` and `/hooks` shows the plugin hooks approved, or the operator decides that Codex does not need them.

**From:** the profile parity repair ([[2026-12-23-check-profile-parity-sh-fails-with-25-problems-three]])
