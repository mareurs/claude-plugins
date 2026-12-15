---
kind: entry
status: open
title: 'codescout-display messages card: release, drop session-toast from six profiles'
created: 2026-12-15
entry_kind: residual
log:
- '2026-12-15 open created codescout:17152eae-fd58-4c36-a1f1-d571f74fe5bd'
status_since: 2026-12-15
---

Open after commits 449af716 and 0ce4d9ad: (1) release codescout-display (new feature, version bump by scripts/release.sh, NO_PUSH=1 unless the operator asks); until then no profile runs the card, and the plugin.json, marketplace and README descriptions of codescout-display still name only tool cards. (2) session-toast is gone from the marketplace, but its key session-toast@sdd-misc-plugins is still enabled in settings.json and installed_plugins.json of ~/.claude, ~/.claude-sdd, ~/.claude-kat, ~/.claude-stef, ~/.claude-albert and ~/.claude-codemode: remove it from all six (rule OP-4). (3) Unmeasured: ui.render in a Team profile; the card draws a Stop feedback in the band, so it is not in the scroll-back.
