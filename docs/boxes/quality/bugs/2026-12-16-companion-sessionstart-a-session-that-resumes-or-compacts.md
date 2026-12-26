---
kind: entry
status: fixed
title: 'companion SessionStart: a session that resumes or compacts never gets the seeded scratch box, so one older than the seed has none until it adds an entry'
closed: 2026-12-16
created: 2026-12-16
entry_kind: bug
log:
- '2026-12-16 open created codescout:7e910a5c-ffda-4abe-ac50-92969d8a6aa1'
- '2026-12-16 open -> fixed codescout:6c9ebd17-73cd-4dd1-b30a-66ff51946c75'
severity: low
status_since: 2026-12-16
---

**Summary.** `scratchSeedDue` (`codescout-companion/hooks/scratch-pointer.mjs`) seeds the box only when it is empty AND the source is `startup` or `clear`. A session whose only `startup` was before the seed existed gets resumes and compacts for days and no box.

**Seen (2026-12-16).** da85ba6f (profile `~/.claude-kat`, report-poc) had no scratch box at about 16:15 UTC; `box scratch --session ... list` said so. Its first entry came at 16:16:54, when a peer asked it to write one.

**Evidence, from its transcript.**
- `SessionStart:startup` once, 2026-12-12T05:38Z; then one `resume` and four `compact`. No `clear`.
- All six ran `session-start.mjs` and each carried the teaching text "Scratch box: ...": the hook ran, and told the session how.
- None carried "made by the start hook".
- The seed came with 4ac48a93 (2026-12-15), released in 1.27.0 (08828d59, 2026-12-15 16:10 +02:00), after that `startup`.

**Ruled out.** The profile (the hook ran there), the repository, and another session id (the entry of 16:16 is under da85ba6f's own id). Which plugin version the running process used was not checked: with `resume` or `compact` as the source, no version seeds.

**Effect.** Nothing was lost by the missing box itself: a first `add` makes it. The session was never shown its own box with a real entry, and filed nothing until asked.

**Wanted (operator, as relayed by session a1f7dd5b):** at SessionStart the hook makes the box, says it did, and how to use it. One way: seed on any source when the box is empty. Not tried.

## Closed

Fixed in 16497fa9, released as codescout-companion 1.27.3 (a8a5ad8a, local, not pushed). The start hook now makes the box for a session that has none, whatever its source. Checked with the real binary: a resume with no box files the plan; a second resume and a compact with all entries closed file nothing.
