---
kind: entry
status: done
title: 'vercel plugin installed in ~/.claude-stef without its packages: bun is not installed on this machine'
closed: 2026-12-27
created: 2026-12-23
entry_kind: residual
log:
- '2026-12-23 open created codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
- '2026-12-27 open -> done codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
source: Plugin sync of ~/.claude-stef, 2026-12-23
status_since: 2026-12-27
topics:
- plugins
---

**What is open:** `claude plugin install vercel@claude-plugins-official` (0.56.0, profile `~/.claude-stef`, 2026-12-23) answered that the packages the plugin lists were not installed, because it needs bun, which is not installed on this computer; parts of it may not work. It also said that updating or reinstalling this version will not install them. Not checked: which parts fail, and the state in the other profiles.

**Done when:** bun is installed and the plugin's packages are present in the profiles that enable vercel, or the operator decides that the missing parts are not needed.

**From:** the plugin sync of `~/.claude-stef` with `~/.claude`

## Closed

The plugin is turned off (`enabledPlugins` false) in `~/.claude` and `~/.claude-stef`, the only two profiles that had it, checked 2026-12-28. No profile enables it, so its missing packages are not needed.
