---
kind: entry
status: open
title: scratch-pointer text says entries expire 14 days after the session stops, but a box with only closed entries is removed at the first sweep
created: 2026-12-19
entry_kind: bug
log:
- '2026-12-19 open created codescout:3567f29b-1014-4ba6-8667-16fe7a9dfe5a'
severity: low
status_since: 2026-12-19
---

**Where:** `codescout-companion/hooks/scratch-pointer.mjs:16`, `SCRATCH_SESSION_TEXT`: "Entries expire 14 days after the session stops".

**What is wrong:** in the binary, `sweep_one` (`src/cli/boxes/scratch.rs`) removes a stopped session's box at once when it holds no open entry (`RemovedTerminal`). Only open entries wait for the 14-day TTL. So an entry that the session closed does not last 14 days. It goes at the first sweep after the session stops, with its close reason, and nothing logs it.

**Effect:** a session or an auditor that expects to read a stopped session's closed entries for 14 days finds no box. Seen on 3 of 5 sessions stopped 1-2 days earlier.

**Fix:** say that only open entries are kept, up to 14 days, and that closed ones go with the box. Or change the sweep (friction `2026-12-19-scratch-sweep-deletes-a-stopped-session-s-box-once-no-entry` in the codescout frictions box) and keep the text.
