---
kind: entry
status: fixed
title: scratch-pointer text says entries expire 14 days after the session stops, but a box with only closed entries is removed at the first sweep
closed: 2026-12-23
created: 2026-12-19
entry_kind: bug
log:
- '2026-12-19 open created codescout:3567f29b-1014-4ba6-8667-16fe7a9dfe5a'
- '2026-12-23 open -> fixed codescout:1dc07a26-147e-42aa-b3b1-9be0e2cfda7b'
severity: low
status_since: 2026-12-23
---

**Where:** `codescout-companion/hooks/scratch-pointer.mjs:16`, `SCRATCH_SESSION_TEXT`: "Entries expire 14 days after the session stops".

**What is wrong:** in the binary, `sweep_one` (`src/cli/boxes/scratch.rs`) removes a stopped session's box at once when it holds no open entry (`RemovedTerminal`). Only open entries wait for the 14-day TTL. So an entry that the session closed does not last 14 days. It goes at the first sweep after the session stops, with its close reason, and nothing logs it.

**Effect:** a session or an auditor that expects to read a stopped session's closed entries for 14 days finds no box. Seen on 3 of 5 sessions stopped 1-2 days earlier.

**Fix:** say that only open entries are kept, up to 14 days, and that closed ones go with the box. Or change the sweep (friction `2026-12-19-scratch-sweep-deletes-a-stopped-session-s-box-once-no-entry` in the codescout frictions box) and keep the text.


## Fix provenance

- **SHA:** 1a804a23705165d01080c5fedcd58e78ac8d6020 (codescout, experiments)
- **patch-id:** 446069017567491d63648005ac7975ef66c39767

## Closed

The sweep changed, not the text: since codescout 1a804a237 a stopped session's box that holds only closed entries stays until the 14-day TTL (test a_dead_box_with_only_terminal_entries_is_kept_until_ttl_then_removed). The text now says "Entries are kept 14 days after the session stops". Read in the code 2026-12-23; the sweep was not run on an aged box.
