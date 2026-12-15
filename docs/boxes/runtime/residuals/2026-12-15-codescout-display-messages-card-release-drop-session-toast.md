---
kind: entry
status: done
title: 'codescout-display messages card: release, drop session-toast from six profiles'
closed: 2026-12-15
created: 2026-12-15
entry_kind: residual
log:
- '2026-12-15 open created codescout:17152eae-fd58-4c36-a1f1-d571f74fe5bd'
- '2026-12-15 open -> done codescout:17152eae-fd58-4c36-a1f1-d571f74fe5bd'
status_since: 2026-12-15
---

Open after commits 449af716 and 0ce4d9ad: (1) release codescout-display (new feature, version bump by scripts/release.sh, NO_PUSH=1 unless the operator asks); until then no profile runs the card, and the plugin.json, marketplace and README descriptions of codescout-display still name only tool cards. (2) session-toast is gone from the marketplace, but its key session-toast@sdd-misc-plugins is still enabled in settings.json and installed_plugins.json of ~/.claude, ~/.claude-sdd, ~/.claude-kat, ~/.claude-stef, ~/.claude-albert and ~/.claude-codemode: remove it from all six (rule OP-4). (3) Unmeasured: ui.render in a Team profile; the card draws a Stop feedback in the band, so it is not in the scroll-back.

## Closed

Done 2026-12-15: codescout-display 0.2.0 released locally (6e1d1f6d, NO_PUSH=1; descriptions updated in 2ef8d262); message cards in the style of tool cards and session-bridge tool cards (2e532428). session-toast removed from settings.json and installed_plugins.json of ~/.claude-sdd, -kat, -stef, -albert and -codemode (~/.claude was already clean) and its cache deleted in all six profiles; backups are in the session scratchpad. Parity holds across 11 plugins after sync-codex.py codescout-companion 1.26.24. Still open and not filed: the push (the operator pushes), /reload-plugins in the open sessions, ui.render in a Team profile (not measured).
