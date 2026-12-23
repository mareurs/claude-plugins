---
kind: entry
status: open
title: 'vercel plugin installed in ~/.claude-stef without its packages: bun is not installed on this machine'
created: 2026-12-23
entry_kind: residual
log:
- '2026-12-23 open created codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
source: Plugin sync of ~/.claude-stef, 2026-12-23
status_since: 2026-12-23
topics:
- plugins
---

**What is open:** `claude plugin install vercel@claude-plugins-official` (0.56.0, profile `~/.claude-stef`, 2026-12-23) answered that the packages the plugin lists were not installed, because it needs bun, which is not installed on this computer; parts of it may not work. It also said that updating or reinstalling this version will not install them. Not checked: which parts fail, and the state in the other profiles.

**Done when:** bun is installed and the plugin's packages are present in the profiles that enable vercel, or the operator decides that the missing parts are not needed.

**From:** the plugin sync of `~/.claude-stef` with `~/.claude`
