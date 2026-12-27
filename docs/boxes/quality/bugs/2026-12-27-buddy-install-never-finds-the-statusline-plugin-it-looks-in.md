---
kind: entry
status: fixed
title: 'buddy:install never finds the statusline plugin: it looks in plugins/statusline, which no profile has'
closed: 2026-12-27
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-27 open -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: low
status_since: 2026-12-27
---

**Effect:** `buddy/commands/install.md` tests `$CFG/plugins/statusline`. No Claude Code profile on this machine has that folder; plugins are under `plugins/cache/<marketplace>/`, or are read in place. So the command always chooses standalone mode (checked 2026-12-27; the command itself was not run).
**Fix:** ask the install record (`plugins/installed_plugins.json`) for a `statusline@` key.

## Closed

Fixed in 0dfa513f. The snippet looks for a `statusline@` key in `plugins/installed_plugins.json` of the active profile. Test: `test_install_picks_the_mode_from_the_install_record`.
