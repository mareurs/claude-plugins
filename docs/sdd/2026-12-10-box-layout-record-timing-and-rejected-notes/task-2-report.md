# Task 2 report: tracker-hygiene D15 skips known notes

Commit: 405312b7 `feat(tracker-hygiene): D15 skips a layout note the operator rejected` (base be7d62a0). Not pushed.

## Implemented

- `references/layout-notes.md`: new "Known notes" block. It gives the exact call (with `--all`), says the call prints each row's status, says no `codescout/layout` collection means no note is known and the call is skipped, restates the definition, the deferred rule, the `dropped` rule and the `mined` rule byte-for-byte, and says a known note is not a finding, does not count toward the streak, is printed as one line (`known: <note> rejected <date> [[key]]`), and that all-known `layout_notes` is no finding. The "writes no move" sentence now says "each note that is not known".
- `SKILL.md` D15 row, Detect cell only: "`layout_notes` of `codescout box check --json` holds a note that is not known".
- `tracker-hygiene.test.sh`: 11 new tests (8 phrase pins from the brief, 2 extra pins: skip-the-call rule and all-known-is-no-finding, 1 D15 row Detect pin).

## RED

Run against the base text of the skill dir (`git archive be7d62a0` into a scratch dir, with the new test file): 11 new tests FAIL, all 11 as expected:

```
FAIL: layout-notes.md gives the exact call with --all -- layout-notes.md lacks: codescout box codescout/layout list --all --decision rejected --finding layout-note
FAIL: layout-notes.md: a known note is not a finding -- ... lacks: A known note is not a finding
FAIL: layout-notes.md: a known note does not count toward the streak -- ... lacks: does not count toward the streak
FAIL: layout-notes.md: the sweep prints a known note as one line -- ... lacks: prints it as one line
FAIL: layout-notes.md defines a known note -- ... lacks: A note is known when every collection address it names has a `layout-note` row with `decision` `rejected`.
FAIL: layout-notes.md: a deferred row is never known -- ... lacks: A deferred row is never known.
FAIL: layout-notes.md: a dropped row is skipped -- ... lacks: A row with status `dropped` is not a rejection that stands: skip it.
FAIL: layout-notes.md: a mined row still makes a note known -- ... lacks: A row closed `mined` still makes its note known.
FAIL: layout-notes.md: with no layout collection no note is known and the call is skipped -- ...
FAIL: layout-notes.md: all-known layout_notes is no finding -- ...
FAIL: the D15 row fires on a note that is not known -- row D15 lacks: a note that is not known
```

(That scratch copy also showed 5 other FAILs, "no skill line reads a user's ...-.md" Traceback and "archive, distill and migration share the owner gate". They come from the scratch dir lacking repo-relative paths. They are not in the worktree run and are unrelated.) The first RED run in the worktree itself (before the 2 extra pins were added) gave `Passed: 130  Failed: 9`.

## GREEN

`bash codescout-companion/skills/tracker-hygiene/tracker-hygiene.test.sh` -> `Passed: 141  Failed: 0` (130 + 11).

## Mutation (scratch copy in the scratchpad dir, worktree untouched)

Mutated: `still makes` -> `makes`, `list --all --decision` -> `list --decision`, `does not count toward the streak` -> `counts toward the streak`, D15 Detect cell back to `is not empty`. Result: `Passed: 132  Failed: 9`; the 4 relevant FAILs:

```
FAIL: layout-notes.md gives the exact call with --all -- ...
FAIL: layout-notes.md: a known note does not count toward the streak -- ...
FAIL: layout-notes.md: a mined row still makes a note known -- ...
FAIL: the D15 row fires on a note that is not known -- row D15 lacks: a note that is not known
```
(the other 5 are the same scratch-path artifacts as above.)

## Suites (in the worktree, after the change)

| suite | result |
|---|---|
| box-layout/box-layout.test.sh | 154 passed, 0 failed |
| box-layout/layout-fixture.test.sh | 27 passed, 0 failed |
| box-layout/layout-inventory.test.sh | 77 passed, 0 failed |
| tracker-hygiene/tracker-hygiene.test.sh | Passed: 141 Failed: 0 |
| tests/test-skill-call-legality.sh | 72 passed, 0 failed, 0 skipped |
| tests/test-skill-frontmatter-yaml.sh | 40 passed, 0 failed |
| tests/test-skill-positional-tokens.sh | 9 passed, 0 failed |
| scripts/check-versions.sh | All versions consistent (rc 0) |
| pytest codescout-companion/skills/box-layout/layout-box/scripts/tests | 68 passed |
| pytest codescout-companion/skills/tracker-hygiene/hygiene-box/scripts/tests | 11 passed |

Which "two pytest folders" the plan means is not named; I took the `layout-box` and `hygiene-box` test dirs (the two skills the work touches). I did not run `buddy` pytest (`cd buddy && pytest`).

## wc -c

- tracker-hygiene/SKILL.md: 15194 (cap 15360, 166 free; +18 bytes)
- box-layout/SKILL.md: 12267 (not changed; its cap check passes inside box-layout.test.sh)

## Files changed

`codescout-companion/skills/tracker-hygiene/SKILL.md` (D15 row), `.../references/layout-notes.md`, `.../tracker-hygiene.test.sh`. No other file, no version bump, no box-layout file.

## Self-review

- The four sentences and the call are byte-for-byte as in the brief and pinned with `grep -qF`.
- No wording lets a known note enter D15's finding count; the "writes no move" sentence and the Detect cell both say "not known".
- Streak, one-line, all-known, and no-collection rules are present.
- SKILL.md Phase 2 and Graduation text untouched (the Phase 2 line "relay `layout_notes` as printed" still stands; the reference narrows it).

## Concerns

- Process slip, repaired: my first test edit omitted `workspace` and landed in the main checkout `/home/marius/work/claude/claude-plugins`. I moved the diff to the worktree via `git apply` and ran `git checkout --` on that one file in main; `git status` there is clean and its HEAD is untouched. Nothing else in main was touched.
- The extra two pins (skip-the-call, all-known) go beyond the brief's list; remove them if unwanted.
- The one-line format `known: <note> rejected <date> [[key]]` is copied from the Gate line of box-layout (spec line 68); the spec for D15 says only "one line".
