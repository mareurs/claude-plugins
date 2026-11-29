---
kind: entry
status: open
title: 'codescout-display-dev: dev copy of the fixed display mod stands in for the installed 0.1.8'
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
status_since: 2026-11-29
---

**What:** To check the replyOf fix on screen without a release, ~/.claude-codemode/settings.json has codescout-display@sdd-misc-plugins set to false (backup settings.json.bak-20261129 holds the original) and a copy of the repo's codescout-display, keeping the name codescout-display (version 0.1.8-dev; a different name is refused: the state atoms belong to the plugin of that name), sits in dev-mods/<session>/codescout-display-dev. It loads at the end of the turn. Undo: set the installed plugin back to true and delete the dev folder.

**Not known:** how the object replies (memory, run_command) look as cards.
