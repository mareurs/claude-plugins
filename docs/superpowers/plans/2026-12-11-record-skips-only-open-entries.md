# `record` skips a row only for an open entry — Implementation Plan

> **ABANDONED 2026-12-11.** Task 1 stopped at Step 5: the real binary refuses a same-title row of the same UTC day (`path exists`), so the change cannot work. See the spec's Status line and `docs/sdd/2026-12-11-record-skips-only-open-entries/task-1-report.md`. Nothing was merged.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `layout-box/scripts/record.py` stops skipping a row because of a terminal entry (`dropped`, `mined`) of the same title filed today, so a same-day `reopen` files its row.

**Architecture:** One constant and one filter in `file_rows`; pytest tests with the fake `codescout` module; one real-binary stanza in `layout-fixture.test.sh`; two text edits that state the new rule.

**Tech Stack:** Python 3 (pytest), bash tests, codescout 0.15.0 (real binary in the fixture).

**Spec:** `docs/superpowers/specs/2026-12-11-record-skips-only-open-entries-design.md`.

## Global Constraints

- The binary, the row format, the verb arguments and `layout-box/readme.md` do not change. Only the files named in Task 1 change.
- `codescout-companion/skills/box-layout/SKILL.md` stays under 12288 bytes (12267 now) and is not edited by this plan. `tracker-hygiene` is not touched.
- Every new test fails against the code or text before the change (run it RED first and put the failing output in the report). A test that pins the old rule is replaced, not kept.
- No version bump (the operator runs `release.sh`). Commit by exact names, trailer `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; `git add` explicit paths.
- Plugin text states the current situation only; English; Simplified Technical English as the existing skill text.

## Review Focus

- An `open` entry filed today still blocks its row (no double filing in one day); an entry with no `status` or an unknown status still blocks.
- A `mined` entry filed today does not block, as a `dropped` one.
- Two rows with the same title in one input are still filed once.
- On the real binary, `find_iter` rows carry `status` (the fixture proves it): if the same-day row after `close … dropped` is still `skipped`, the premise is false.

---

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
