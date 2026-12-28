---
kind: entry
status: fixed
title: miner-guidance.test.mjs fails when the path of TMPDIR holds the word scratch
claimed_by: a703132e-7c6c-4bb0-a792-a09ab1016d6e
closed: 2026-12-28
created: 2026-12-28
entry_kind: bug
log:
- '2026-12-28 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-28 open -> taken codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-28 edited:claimed_by codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-28 taken -> fixed codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: low
status_since: 2026-12-28
---

**Seen (run 2026-12-28, on `main` too):** with `TMPDIR` set to a folder whose path holds the word `scratch` (the scratchpad of a Claude Code session does), `codescout-companion/hooks/miner-guidance.test.mjs` fails: "shared main: miner payload must not hold scratch". With another `TMPDIR` its 15 tests pass.

**Cause (read from the message, not traced):** the payload names the fixture project by its path, and the test searches the whole payload for the word.

**Fix, not started:** search for the scratch line itself, or take the fixture path out of the payload first.

## Closed

Fixed in `97137d87` (2026-12-28): the test takes the path of its folder out of the payload first. Green with a TMPDIR that holds `scratch`.
