---
kind: entry
status: done
title: 'frontend-design loads twice in client/report-poc under ~/.claude-stef: Anthropic Directory local-scope copy plus the user-scope one'
closed: 2026-12-29
created: 2026-12-23
entry_kind: residual
log:
- '2026-12-23 open created codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
- '2026-12-29 open -> done codescout:f0c65e78-2121-4078-ae91-2c891d4c5fc0'
source: Plugin sync of ~/.claude-stef, 2026-12-23
status_since: 2026-12-29
topics:
- plugins
---

**What is open:** after `claude plugin install frontend-design@claude-plugins-official --scope user` in `~/.claude-stef` (2026-12-23), the installer said that `frontend-design` is also installed from Anthropic Directory with local scope in `/home/marius/work/acme/client/report-poc`, so both load there.

**Done when:** one copy loads in that project. The installer names the command, to run in that project with this profile: `claude plugin install frontend-design@claude-plugins-official --replace --scope local`.

**From:** the plugin sync of `~/.claude-stef` with `~/.claude`

## Closed

Read on 2026-12-29: `~/.claude-stef/plugins/installed_plugins.json` holds one frontend-design record, the Anthropic Directory copy with local scope, and the profile's settings enable no other. One copy loads in that project.
