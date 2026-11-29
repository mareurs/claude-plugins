---
kind: entry
status: fixed
title: Native Grep answered by the redirect reports numFiles 0 and no filenames for files_with_matches
closed: 2026-11-29
created: 2026-11-29
entry_kind: bug
log:
- '2026-11-29 open created codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
- '2026-11-29 open -> fixed codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
status_since: 2026-11-29
---

**Summary:** what is broken, and who is affected.

**Symptom:** the exact observed behavior, verbatim.

**Reproduction:** copy-pasteable steps, with the output of `git rev-parse HEAD`.

**Root cause:** the mechanism, with `path:line`. Add one line for what measured it.

**Evidence:** quoted output, with its source.

**Fix:** where the change lives. A workaround stays `mitigated`.

**Tests added:** the regression test and its `path:line`, or why there is none.

**Resume:** the next concrete action.

## Closed

Fixed in aa5e060e; checked live after /reload-plugins: files_with_matches returned numFiles 3 and the three filenames.
