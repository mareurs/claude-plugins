---
kind: entry
status: open
title: 'Codex on this machine: one ~/.codex, a local marketplace, four plugins and the codescout MCP server'
created: 2026-11-24
entry_kind: measurement
log:
- '2026-11-24 open created codescout:9b880af2-23db-4b95-9e16-ebb0c6f8d466'
- '2026-12-23 edited:title codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
status_since: 2026-11-24
topics:
- machine-linux
---

- Only `~/.codex` exists. Marketplace `sdd-misc-plugins` is the LOCAL path of this checkout (`[marketplaces.sdd-misc-plugins] source_type = "local"`), so `codex plugin marketplace upgrade` does nothing for it; `codex plugin add <plugin>@sdd-misc-plugins` (run by `scripts/sync-codex.py`) re-copies a plugin from the working tree into `~/.codex/plugins/cache/`.
- Installed: `buddy`, `codescout-companion`, `legible`, `session-bridge`. Their hooks are approved (`sync-codex.py --check`: 4, 20, 0 and 3 trusted, 0 to review), and no hook is switched off.
- MCP servers: `codescout` (`~/.cargo/bin/codescout start`) and `session-bridge`. In `codex exec` a codescout call that needs approval (seen: `memory` list) is cancelled, because exec cannot ask.

**Valid:** dated 2026-12-23
