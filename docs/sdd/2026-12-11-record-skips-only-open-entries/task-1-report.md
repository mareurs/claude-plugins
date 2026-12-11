# Task 1 report: NEEDS_CONTEXT (stopped at Step 5 GREEN)

## State of the worktree (uncommitted, nothing committed)
Changed so far: `record.py` (TERMINAL, filter, comment, docstring), `tests/test_record.py` (new tests), `layout-fixture.test.sh` (repo E: E2 asserts `^filed `, E3 and `git mv` removed, comment updated).
Not done: Step 6 text (`execute.md`, `box-layout.test.sh`, parent spec line 70), Step 7 suites, Step 8 commit.

A stray edit of `test_record.py` landed in the main checkout once (I left `workspace` off one call). I reverted it with `git checkout -- <that file>`; `git status` of the main checkout is clean.

## Steps 1-2 RED (pytest)
`python3 -m pytest .../layout-box/scripts/tests/test_record.py -q` before the code change: `3 failed, 37 passed`.
Failed: `test_closed_entry_of_today_does_not_block[dropped]`, `[mined]` (`assert 'skipped' not in out`), `test_closed_entry_of_today_files_a_repeated_title_once` (`assert 0 == 1`). The `open`/no-status/unknown-status/`None`-status tests pass before and after (they pin that those still block).

## Steps 3-4 GREEN (pytest)
After the change: test_record.py `40 passed`; whole folder `74 passed`.

## Step 5 fixture
RED, before the code change: `FAIL: same-day row after a drop -- skipped e: layout-note bugs/bugs: a live entry has this title` (25 passed, 1 failed).
After the code change: still a FAIL, but a different one, not `skipped`:
`FAIL: same-day row after a drop -- NOT DONE — codescout failed: path exists: docs/boxes/codescout/layout/2026-12-11-e-layout-note-bugs-bugs.md; give another title, or update the entry that is there` (25 passed, 1 failed).

## Finding
The premise that `find_iter` rows carry `status` holds: the row passed the filter and reached `codescout.doc.create`. The filter is no longer the blocker. The real binary now refuses the create: the key (and file name) of an entry is the UTC date plus a slug of the title, and `close ... dropped` leaves the file in place. A same-day row of the same title therefore asks for the path of the dropped entry, and `doc.create` refuses with `path exists`. `record.py` does not catch it (`main` prints it as `NOT DONE` and exits 2, and every later row of the input files nothing after that point if it was a multi-row input).
`codescout call doc --schema` shows no `key` parameter on `create`: only `title`, `rel_path` (not for `collection` creates), `collection`, `extra`, `body`, `tags`. So a different key needs a different title or an archive/move of the old entry.

I did not invent a mechanism. Options for the operator (each changes the design, not the filter alone):
1. Suffix the title or key of a reopened row (for example `... (reopened)`), which changes the title that `record` and the readers compare.
2. Move the closed entry out of the way first (archive, or `git mv` to another day), which `record` has no right to do (`doc.create` is the one write door).
3. Accept the limit: a same-day reopen cannot file (then the code change is only a more honest filter, and the `execute.md` text must say the real rule).
4. Ask the codescout maintainers for a key-collision suffix in `doc.create`.

The Step 3 filter is still correct and tested on the fake; the fake does not model the path collision, so the fake tests would pass while the real binary fails. This is the anti-goal named in the spec ("a fix that passes on the fake but not on the real binary").
