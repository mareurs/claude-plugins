---
kind: entry
status: fixed
title: Stale lines in the READMEs of the companion and buddy and in removal.md
closed: 2026-12-27
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-27 open -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: low
status_since: 2026-12-27
---

Found while the memories were checked on 2026-12-27:
- `codescout-companion/README.md`, the paragraph on stock Codex and `sandbox_permissions`: it says the hook routes the call to codescout. `hooks/core/pre-tool.mjs` leaves such a call to the host on Linux.
- `buddy/README.md`, the row of `/buddy:focus`: "shown in statusline". No statusline code reads the focus path.
- `codescout-companion/skills/migrating-trackers/references/removal.md:30`: it names a section of CLAUDE.md that is now in memory `conventions`.
- `README.md`: the version table lacks `compact-skill-filter` (`scripts/check-versions.sh` warns).

## Closed

Fixed in 0dfa513f: all four places. `scripts/check-versions.sh` warns no more.
