---
kind: entry
status: fixed
title: 'compact-skill-filter: a skill it keeps is lost at the first compaction after the session restarts'
closed: 2026-12-27
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 open -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: medium
status_since: 2026-12-27
---

**Seen:** when the mod rewrites the `invoked_skills` list, Claude Code stores the list with empty skill texts (`textRewritten`, `content: ""`). In the same process the skill still comes back. After a restart (`--resume`) the engine rebuilds its list from those empty texts, so the next compaction brings back nothing, the allowed skills included.

**Measured, 2026-12-27.** Local transcripts since 2026-12-13, structure only, lists that held reconnaissance:

| Last list | New process since (resume or fork) | Same process |
|---|---|---|
| not rewritten | back 29 of 29 | back 47 of 47 |
| rewritten by the mod | lost 17 of 17 | back 50 of 50 |

Mechanism, live, throwaway sessions (haiku): stored text emptied, then restart and `/compact`: lost 3 of 3; the same without emptying: back 3 of 3 (`~/.cache/buddy-hooks-acc/blank.py`, `blank.out`).

**Fix, not started:** rewrite only a list that holds no allowed skill (drop it whole); pass any other list through unchanged. Cost: the other skills of such a list come back too. Today buddy's reload block hides the loss for reconnaissance only.

**Also:** in one profile the mod has not acted since 2.1.354. The debug log of a headless run there says `prompt.attachment bypassed by cc-plugin-sec-default (tier user)`: a built-in security module of Claude Code. Why only there is not known; do not work around it.

## Closed

Fixed: a list with an allowed skill passes unchanged, any other list is dropped whole (9e0ab422); pinned by the unit tests of the filter. Not seen live with the mod acting: in the profile of the check a built-in security module bypasses it. The mechanism, an untouched list survives a restart, was measured live, 3 of 3.
