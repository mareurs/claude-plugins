---
kind: entry
status: open
title: hint-echo and session-toast disabled in the codemode profile
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
status_since: 2026-11-29
---

**What:** hint-echo and session-toast are disabled in ~/.claude-codemode/settings.json (enabledPlugins false), because sec-default denies their classic.* hooks there. Backup: settings.json.bak-20261129. Takes effect on /reload-plugins or restart. Re-enable by setting both back to true once the sec-default question (organization policy vs Code Mode) is settled with the same probe in ~/.claude-stef.
