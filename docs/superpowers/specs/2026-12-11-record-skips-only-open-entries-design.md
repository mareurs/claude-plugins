# `record` skips a row only for an open entry — Design

Date: 2026-12-11. Status: ABANDONED 2026-12-11 (the operator chose "renounce the change" after Task 1 stopped at Step 5). The premise was false: the key of an entry is the UTC date plus a slug of its title, and `close … dropped` leaves the file in place, so the real binary refuses a same-title row of the same day (`path exists: …`). The skip in `record.py` is a guard, not a defect. Evidence: `docs/sdd/2026-12-11-record-skips-only-open-entries/task-1-report.md`. Nothing from this design was merged. Originally approved by the operator in conversation ("da", 2026-12-11).
Parent: `2026-12-10-box-layout-record-timing-and-rejected-notes-design.md` (its line "a reopen on the UTC day of the rejection files no new row" is the limit this design removes).

## Intent

The `box-layout` skill closes a rejected layout row as `dropped` when the operator says `reopen`, then files the reopened row with `record`. Today `layout-box/scripts/record.py` skips a row when any entry with the same title was filed today, whatever its status. A reopen on the UTC day of the rejection therefore files nothing, and the note comes back known on the next run. The docstring of `record.py` already says "live entry", and `codescout box … list` does not count a `dropped` entry as live. The code is the part that disagrees.

## Goals

- `record` skips a row only when an entry of the same title, filed today (or with no readable date), is not in a terminal status.
- A same-day reopen files its row.
- The `layout-box` readme stays the one source of the terminal statuses (`mined`, `dropped`).

## Non-goals

- No change to the codescout binary, to the row format, to the verb's arguments or to the readme.
- No reading of the readme at run time: one template holds these statuses, so a constant that names them is enough.

## Anti-goals

- A fix that makes `record` file the same open row twice in one day (an `open` entry of today must still block).
- A fix that passes on the fake in `test_record.py` but not on the real binary: the fixture must show a same-day row filed after `close … dropped`.

## Approaches

1. **Skip only non-terminal entries, with a constant `TERMINAL = {"mined", "dropped"}` (chosen).** One line of logic, same shape as today. An entry with a missing or unknown status still blocks, as an entry with no readable date does today.
2. Read the terminal statuses from the readme at run time. Rejected: one template, two statuses, and a parser that must itself be tested.
3. Leave the limit and keep the sentence in `references/execute.md`. Rejected: the sentence tells the operator to expect a lost row.

## Design

- `record.py`: `seen` takes an entry only when `filed_on(r) in (day, None)` and `r.get("status") not in TERMINAL`. The docstring (lines 21-25) and the comment above `seen` say so.
- `test_record.py`: a `dropped` entry of today does not block; a `mined` entry of today does not block; an `open` entry of today blocks (exists); an entry with no `status` blocks.
- `layout-fixture.test.sh` repo E (real binary): after `close … dropped`, a `deferred` row of the same source filed the same day is FILED. The `git mv` to `2000-01-01-…` and its assertion go away.
- `references/execute.md`: the sentence "A row whose title was filed today is skipped (section 7), so a reopen on the day of the rejection files no new row." becomes "A closed row (`dropped` or `mined`) does not block a new row, so the reopen files its row at once." Its test pin in `box-layout.test.sh` follows.
- The parent spec's line 70 loses its limit clause.

## Left to the builder

The exact wording of the new tests and of the docstring. The release is the operator's call (`release.sh`, `NO_PUSH=1`).
