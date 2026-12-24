---
kind: entry
status: done
title: 'background wake: a CLI override keeps plugin lookup local across marketplaces'
closed: 2026-12-24
created: 2026-11-28
entry_kind: win
log:
- '2026-11-28 open created codescout:anonymous'
- '2026-12-24 open -> done codescout:f89fb351-d513-4860-a36f-08913d1233cd'
status_since: 2026-12-24
---

**What happened:** Limiting the Codex plugin listing to the repository marketplace returned quickly, but the launcher tests cover a companion installed under another marketplace and reject multiple enabled copies.

**What I did:** Checked the installed CLI feature and compared live responses. Disabling remote_plugin for the listing returned the selected local companion in 0.6 seconds with the same installed-array schema. The scoped-marketplace shortcut would have hidden eligible companion installs and could have bypassed the duplicate check.

**Worth keeping:** Verify the scope of a live CLI lookup against the caller's existing selection rules before narrowing it for latency.

## Closed

A general habit that names nothing of this repository. Check the scope of a CLI lookup against the selection rules of its caller.
