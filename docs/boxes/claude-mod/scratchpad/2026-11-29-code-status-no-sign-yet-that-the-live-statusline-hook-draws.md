---
kind: entry
status: open
title: 'code-status: no sign yet that the live StatusLine hook draws; DIAG status lines are in the module and must be removed'
created: 2026-11-29
entry_kind: residual
log:
- '2026-11-29 open created codescout:eac98f85-e112-4de3-a572-c77c448636b6'
status_since: 2026-11-29
---

After /reload-plugins nothing showed in the real session while the mocked test passes (text with pet, branch, 34%, 5h reset, cost). `register.tsx` now pins `DIAG refresh ...` and `DIAG render: rows= cols= managed= snap=` through `$.ui.status` to find where the chain stops (candidates: maxRows 0, StatusLine not raised, snap null). Remove the DIAG lines when the cause is known. Also: ctx/limit colours are fixed 256-colour SGR, not theme keys, so light mode is unchecked.
