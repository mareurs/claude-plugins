---
kind: entry
status: open
title: 'buddy:install never finds the statusline plugin: it looks in plugins/statusline, which no profile has'
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: low
status_since: 2026-12-27
---

**Effect:** `buddy/commands/install.md` tests `$CFG/plugins/statusline`. No Claude Code profile on this machine has that folder; plugins are under `plugins/cache/<marketplace>/`, or are read in place. So the command always chooses standalone mode (checked 2026-12-27; the command itself was not run).
**Fix:** ask the install record (`plugins/installed_plugins.json`) for a `statusline@` key.
