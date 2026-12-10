### Task 2: The `record` verb

**Files:**
- Create: `codescout-companion/skills/box-layout/layout-box/scripts/record.py`
- Test: `codescout-companion/skills/box-layout/layout-box/scripts/tests/test_record.py`

**Interfaces:**
- Produces: `main(argv: list[str] | None = None) -> int`. Input: JSON lines on stdin, one object per row, keys `finding`, `source`, `target`, `decision`, `outcome`, `reason` (optional), `proposed_target` (required when `decision` is `changed`). Optional flag `--project <name>`; the default is the basename of `CODESCOUT_PROJECT`. Output: one line per row, `filed <key>` or `skipped <title>: a live entry has this title`. Exit 0, or 2 with `NOT DONE — <reason>` and no write.
- Also: `FINDINGS`, `DECISIONS`, `OUTCOMES`, `TARGET_PREFIXES` constants; `title_of(project: str, row: dict) -> str`; `class Refusal(Exception)`.

- [ ] **Step 1: Write the failing tests.** Load the verb by path with a fake `codescout` module in `sys.modules`, as `docs/boxes/quality/frictions/scripts/tests/test_note.py` does (its `FakeCodescout` and `world` fixture, reduced to `doc.find_iter`, `doc.create` and `box.key()`). Test names and assertions:
  - `test_files_one_entry_per_row`: three rows on stdin; `fake.creates` has three calls with `collection="layout"`, `kind="proposal"`, each `extra` holding all six fields, title `"<project>: <finding> <source>"`; stdout has three `filed ` lines; `main()` returns 0.
  - `test_reason_is_the_body`: a row with `reason` gives `body == reason`; a row without gives `body == "No reason given."`.
  - `test_decision_outside_vocabulary_is_refused`: `decision: "maybe"` gives code 2, stdout starts `NOT DONE — `, `fake.creates == []`.
  - `test_changed_needs_proposed_target`, `test_bad_target_prefix_is_refused`, `test_empty_stdin_is_refused`, `test_non_json_line_is_refused`: each gives code 2 and no create.
  - `test_one_bad_row_files_nothing`: five rows, the fourth invalid; `fake.creates == []`.
  - `test_live_title_is_skipped`: `find_iter` returns a row with the same title; stdout holds `skipped <title>`; no create for it, the others are filed.
  - `test_same_row_twice_in_one_run_files_once`.
  - `test_source_root_prefix_is_stripped_and_other_absolute_path_refused`: `"<ROOT>/docs/trackers/a.md"` is filed as `docs/trackers/a.md`; `"/etc/x"` gives code 2.
- [ ] **Step 2: Run them.** `python3 -m pytest -q -p no:cacheprovider codescout-companion/skills/box-layout/layout-box/scripts/tests`. Expected: FAIL (`record.py` absent).
- [ ] **Step 3: Implement `record.py`.** Follow `note.py`: `Refusal`, `REFUSAL = "NOT DONE — "`, `main` that maps `Refusal` and `codescout.CodescoutError` to code 2. Validate every row first, then read the live titles the way `note.py:396 live_entries` does (copy its filter for the `layout` collection), then create. Track titles filed in this run so a repeat is skipped. `proposed_target` goes in `extra` only when set.
- [ ] **Step 4: Run the tests.** Expected: all PASS.
- [ ] **Step 5: Commit** `record.py` and `test_record.py` by exact name.

