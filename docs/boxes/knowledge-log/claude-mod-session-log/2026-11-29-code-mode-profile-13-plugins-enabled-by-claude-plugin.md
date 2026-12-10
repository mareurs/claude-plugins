---
kind: entry
status: open
title: 'code mode profile: 13 plugins enabled by claude plugin install with CLAUDE_CONFIG_DIR set, /reload-plugins takes it from 4 to 15 plugins'
created: 2026-11-29
entry_kind: win
log:
- '2026-11-29 open created codescout:eac98f85-e112-4de3-a572-c77c448636b6'
status_since: 2026-11-29
---

Profile ~/.claude-codemode, 2026-11-29. `claude plugin install <p>@<marketplace>` run from a session whose CLAUDE_CONFIG_DIR is the profile writes only that profile (settings enabledPlugins + installed_plugins.json, installPath inside the profile cache); no hand edit. First party: buddy, legible, hint-echo, session-bridge, codescout-display, session-toast (codescout-companion was there). Third party needed `claude plugin marketplace add obra/superpowers-marketplace` and `anthropics/skills`: superpowers, chrome-devtools-mcp, document-skills, frontend-design, claude-md-management, context7. /reload-plugins: 15 plugins, 71 skills, 28 hooks, 3 MCP servers. Left out: codescout-redirect (not in the marketplace any more, folded into the companion mod), statusline (replaced by the code-status mod), sdd (installed, not enabled, as in the main profile). Seen after the reload: session-toast's UserPromptSubmit hook skipped because cc-plugin-sec-default runs first (the open bug about team organizations). context7 still needs its authenticate call.
