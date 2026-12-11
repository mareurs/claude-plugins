### Task 1: `record.py` filter, tests, fixture, text

**Files:**
- Modify: `codescout-companion/skills/box-layout/layout-box/scripts/record.py` (constant, `file_rows` filter and comment, docstring lines 21-25)
- Modify: `codescout-companion/skills/box-layout/layout-box/scripts/tests/test_record.py`
- Modify: `codescout-companion/skills/box-layout/layout-fixture.test.sh` (repo E, lines ~117-134)
- Modify: `codescout-companion/skills/box-layout/references/execute.md` (the reopen paragraph, line ~53), `codescout-companion/skills/box-layout/box-layout.test.sh` (the pin at line ~315)
- Modify: `docs/superpowers/specs/2026-12-10-box-layout-record-timing-and-rejected-notes-design.md` (line 70)

**Interfaces:**
- Produces: `TERMINAL = {"mined", "dropped"}` in `record.py`; the skip message `skipped <title>: a live entry has this title` is unchanged.

- [ ] **Step 1: Write the failing pytest tests** in `test_record.py`, next to `test_undated_live_entry_blocks`. Rows are `world.live_rows` dicts as in the neighbouring tests (`title`, `status`, `key` or `rel_path` dated `TODAY`):
  - `test_dropped_entry_of_today_does_not_block`: a `dropped` entry of today with the title of `row()`; `record` files the row (`len(world.creates) == 1`, `"skipped" not in out`).
  - `test_mined_entry_of_today_does_not_block`: the same with `mined`.
  - `test_entry_without_status_blocks`: an entry of today with no `status` key; the row is skipped (`skipped <title>` in `out`, `world.creates == []`).
  - Keep `test_live_title_is_skipped` (an `open` entry of today blocks) unchanged.
- [ ] **Step 2: Run `python3 -m pytest codescout-companion/skills/box-layout/layout-box/scripts/tests/test_record.py -q`.** Expected: the `dropped` and `mined` tests FAIL (the row is skipped), the rest pass.
- [ ] **Step 3: Implement.** In `record.py` add `TERMINAL = {"mined", "dropped"}` with a one-line comment that the readme of `layout-box` declares them terminal. In `file_rows`, add `and r.get("status") not in TERMINAL` to the condition that builds `seen`, and update the comment above it. Update the docstring (lines 21-25): a live entry is one that is not terminal; a `dropped` or `mined` entry does not block.
- [ ] **Step 4: Run the pytest file again, then the whole folder** `python3 -m pytest codescout-companion/skills/box-layout/layout-box/scripts/tests -q`. Expected: all pass (68 before; 71 now).
- [ ] **Step 5: Replace the fixture assertion (RED first).** In `layout-fixture.test.sh` repo E: `E2` now asserts a `^filed ` line (`pass "a row of the same title is filed the same day after the old row is dropped"`); delete the `git mv … 2000-01-01-…` line, the `E3` block and the comment lines that describe the same-day skip; update the repo E comment. Run `bash codescout-companion/skills/box-layout/layout-fixture.test.sh` BEFORE Step 3's change is in place to see the RED (stash-free: run it on a scratch checkout of the base commit, or write the stanza first and run it before Step 3). Expected RED: `E2` prints `skipped`. Expected GREEN after Step 3. If `E2` is still `skipped` with Step 3 in place, STOP and report NEEDS_CONTEXT with the real `find_iter` row (the premise that rows carry `status` is false).
- [ ] **Step 6: Text.** In `references/execute.md` replace "A row whose title was filed today is skipped (section 7), so a reopen on the day of the rejection files no new row." with "A closed row (`dropped` or `mined`) does not block a new row, so the reopen files its row at once." In `box-layout.test.sh` replace the `hasref` pin for the old sentence (line ~315) with `hasref 'A closed row (`dropped` or `mined`) does not block a new row'` (RED first). In the parent spec line 70 delete the clause from "`record` skips a row whose title…" to the end of that line, and keep the rest.
- [ ] **Step 7: Run every suite** and put the output in the report: `bash` the three `box-layout` shell tests, `tracker-hygiene.test.sh`, `tests/test-skill-call-legality.sh`, `tests/test-skill-frontmatter-yaml.sh`, `tests/test-skill-positional-tokens.sh`, `scripts/check-versions.sh`, the pytest folders of `layout-box` and `hygiene-box` in two separate runs; `wc -c` of both `SKILL.md` files.
- [ ] **Step 8: Commit** the six files by name: `fix(box-layout): record skips a row only for an open entry; a same-day reopen files its row`.
