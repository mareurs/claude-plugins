---
kind: entry
status: done
title: 'Codescout upstream: investigate shutdown panic, duplicate titles, unknown handles, schema guesses, and working-directory links in the owning checkout'
closed: 2026-12-29
created: 2026-12-19
entry_kind: residual
log:
- '2026-12-19 open created codescout:261bdafd-1b36-4487-af3f-4bb115b415a2'
- '2026-12-29 open -> done codescout:f0c65e78-2121-4078-ae91-2c891d4c5fc0'
status_since: 2026-12-29
---

**Promoted from:** scratch box of session _codex-01a28ab4-4331-75b3-a8c1-7db67618295c, entry 2026-12-18-codescout-upstream-investigate-shutdown-panic-duplicate (moved by the root view of session 261bdafd-1b36-4487-af3f-4bb115b415a2)

2026-12-27: the part about duplicate titles is done for the one caller in this repository: `record.py` of box-layout passes `extra.fixed_stem` (6c3255bf; bug `quality/bugs/2026-12-11-codescout-doc-create-a-second-entry-with-the-same-title-on`). The other parts are not checked.

## Closed

Each part is settled or filed in the codescout repository (checked 2026-12-29). Shutdown panic: fixed there (bug `2026-12-20-codescout-aborts-sigabrt-core-dump-when-a-thread-that`), the rest is in its open entries on SIGABRT. Duplicate titles: 6c3255bf here. Unknown handles: codescout 45df53faa names the closest live handle. Guessed parameters: friction `2026-12-01-codescout-tools-refuse-guessed-parameter-names-tree-depth` here, closed as a duplicate of a codescout entry. Links after a move: bug `2026-12-18-doc-move-leaves-the-relative-links-of-the-moved-file-and-of`, fixed. "Working-directory links" is not explained in the entry; the move of links is the closest match, not a proven one.
