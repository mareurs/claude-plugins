---
kind: entry
status: done
title: A private labeling tool's segment view found no transcript for one session (d6c46c70); the row was left out of the session-kinds sheet
closed: 2026-12-29
created: 2026-12-26
entry_kind: residual
log:
- '2026-12-26 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-29 open -> done codescout:f0c65e78-2121-4078-ae91-2c891d4c5fc0'
status_since: 2026-12-29
---

Seen 2026-12-25 while a labeling sheet was checked: the tool's `segment-view.ts`, given unit `d6c46c70-f508-4636-9895-e74eacdc19b7#1`, printed "transcript not found for session" and exited 0, although a transcript of that session exists under the main profile's `projects` folder; the other 20 units resolved. Cause not looked for. The row was left out of the sheet.

**Where it belongs:** the bug box of that tool's own repository. Not filed there: session dccb64c1 could not write outside this repository without the operator. The operator moves it or drops it.

## Closed

Not a defect, read in the tool's code on 2026-12-29: the session is on that tool's list of blind sessions (sessions in which a sheet was marked), and its transcript reader hides them on purpose. The row was rightly left out.
