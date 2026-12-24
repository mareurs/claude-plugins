---
kind: entry
status: open
title: 'buddy: a setting or a renderer of statusline.py also runs in the harnesses'
created: 2026-12-24
entry_kind: lesson
log:
- '2026-12-24 open created codescout:f89fb351-d513-4860-a36f-08913d1233cd'
status_since: 2026-12-24
---

**Rule:** Before you change what `buddy/scripts/statusline.py` reads, check each launcher under `harnesses/` as well. The OpenCode sidebar (`harnesses/opencode/tui/buddy/tui.js`) renders again only when `inputsKey` changes, so a new input file must go into that key.

**Applies when:** you move or add a setting, a marker file or a duration that the buddy statusline uses.

**Because:** [[2026-12-09-plugin-settings-buddy-verdict-migration-missed-the-opencode]]
