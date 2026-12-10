---
kind: entry
status: done
title: 'code-status: no sign yet that the live StatusLine hook draws; DIAG status lines are in the module and must be removed'
closed: 2026-11-29
created: 2026-11-29
entry_kind: residual
log:
- '2026-11-29 open created codescout:eac98f85-e112-4de3-a572-c77c448636b6'
- '2026-11-29 open -> done codescout:eac98f85-e112-4de3-a572-c77c448636b6'
status_since: 2026-11-29
---

After /reload-plugins nothing showed in the real session while the mocked test passes (text with pet, branch, 34%, 5h reset, cost). `register.tsx` now pins `DIAG refresh ...` and `DIAG render: rows= cols= managed= snap=` through `$.ui.status` to find where the chain stops (candidates: maxRows 0, StatusLine not raised, snap null). Remove the DIAG lines when the cause is known. Also: ctx/limit colours are fixed 256-colour SGR, not theme keys, so light mode is unchecked.

## Closed

Drawn and confirmed by the user in the live session. Cause of the missing pet: `$.session.info().configRoot` is absent unless the project's settings sit elsewhere, so the buddy script was not found; the profile dir is now read from `transcriptPath` (<cfg>/projects/<project>/<session>.jsonl). The DIAG lines are removed. Rows past maxRows (buddy's skills: line) move to the right of the first art row with room. Colours stay fixed 256-colour SGR (light mode unchecked).
