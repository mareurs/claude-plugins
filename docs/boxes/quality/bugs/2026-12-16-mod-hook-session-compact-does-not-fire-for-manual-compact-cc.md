---
kind: entry
status: open
title: Mod hook session.compact does not fire for manual /compact (CC 2.1.348)
created: 2026-12-16
entry_kind: bug
log:
- '2026-12-16 open created codescout:57ce0df8-2b93-4789-babf-e4f9d315294b'
severity: medium
status_since: 2026-12-16
---

**Summary:** what is broken, and who is affected.

**Symptom:** the exact observed behavior, verbatim.

**Reproduction:** copy-pasteable steps, with the output of `git rev-parse HEAD`.

**Root cause:** the mechanism, with `path:line`. Add one line for what measured it.

**Evidence:** quoted output, with its source.

**Fix:** where the change lives. A workaround stays `mitigated`.

**Tests added:** the regression test and its `path:line`, or why there is none.

**Resume:** the next concrete action.

## Now

Measured 2026-12-16 in codemode (CC 2.1.348), mod code-status, a session.compact hook instrumented to log on entry. Three manual /compact runs wrote no entry line, while session.start, turn.complete and session.measure hooks of the same module logged normally. The types doc says session.compact "fires when the conversation is about to be compacted (/compact ...)". Consequence: no mod event fires at a manual compaction; session.measure fires only after the next response (context tokens then correct). The gauge is stale from /compact until the first reply. Also measured: /reload-plugins loads a directory-source mod from the repo working tree, not the versioned cache copy.
