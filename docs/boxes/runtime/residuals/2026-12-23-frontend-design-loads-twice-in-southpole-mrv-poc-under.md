---
kind: entry
status: open
title: 'frontend-design loads twice in southpole/MRV-poc under ~/.claude-stef: Anthropic Directory local-scope copy plus the user-scope one'
created: 2026-12-23
entry_kind: residual
log:
- '2026-12-23 open created codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
source: Plugin sync of ~/.claude-stef, 2026-12-23
status_since: 2026-12-23
topics:
- plugins
---

**What is open:** after `claude plugin install frontend-design@claude-plugins-official --scope user` in `~/.claude-stef` (2026-12-23), the installer said that `frontend-design` is also installed from Anthropic Directory with local scope in `/home/marius/work/stefanini/southpole/MRV-poc`, so both load there.

**Done when:** one copy loads in that project. The installer names the command, to run in that project with this profile: `claude plugin install frontend-design@claude-plugins-official --replace --scope local`.

**From:** the plugin sync of `~/.claude-stef` with `~/.claude`
