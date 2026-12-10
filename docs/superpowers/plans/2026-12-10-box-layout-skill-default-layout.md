# box-layout and tracker-hygiene follow the default layout: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `box-layout` proposes `codescout box mv` rows from the binary's layout notes and records every decided row in a new collection `codescout/layout`; `tracker-hygiene` reports layout notes and moves nothing.

**Architecture:** A new template folder `layout-box` (readme, a `record` verb, a `check` verb) ships inside the `box-layout` skill, in the shape of `recon-box` and `hygiene-box`. `box-layout/SKILL.md` gains the finding, the `mv:` and `summary:` targets, an Execute rule and a Record step. `tracker-hygiene/SKILL.md` gains one read-only detector, D15. Text moves into `references/` so both size caps hold.

**Tech Stack:** Markdown skills, Python 3 verbs (`import codescout` helper module), pytest with a fake `codescout` module, bash structural tests, the real `codescout 0.15.0` binary.

**Spec:** `docs/superpowers/specs/2026-12-10-box-layout-skill-default-layout-design.md`

## Global Constraints

- Every text of the repository is English. Skill text states the current situation only: no "was", no "formerly".
- Size caps: `tracker-hygiene/SKILL.md` at most 15360 bytes (15236 today); `box-layout/SKILL.md` under 12288 bytes (`-lt`, 11104 today). No cap is raised: text moves into `references/`.
- Collection `codescout/layout`: `box: codescout`, `collection: layout`, `lifetime: ledger`, `commit: new-entries`, `entry_kinds: [proposal, friction]`, statuses `open` (initial), `mined` (terminal), `dropped` (terminal), `key_style: dated`, `hot_cap: 12`.
- `proposal` fields: `project`, `finding`, `source`, `target`, `decision`, `outcome`, and `proposed_target` for `changed`. Never `from` or `to`.
  - `finding`: `layout-note`, `homeless`, `unused`, `misused`, `redundant`, `candidate`, `no-box`, `other`.
  - `decision`: `approved`, `changed`, `rejected`, `deferred`. `outcome`: `done`, `refused`, `none`.
  - A `target` starts with `mv:<box>/<collection>`, `new:<template> <box>/<collection>`, `summary:<new first sentence>`, `archive` or `no-box`.
- The entry title is `<project>: <finding> <source>`. A live entry with the same title is skipped and named in the output.
- `record` writes only through `codescout.doc.create`, as `docs/boxes/quality/frictions/scripts/note.py` does. A refusal prints `NOT DONE — <reason>` and exits 2.
- D15 `layout-note`: confidence `high`, read-only, input is `layout_notes` of the top-level `codescout box check --json`.
- `git add` explicit paths, never `-A`. End every commit message with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Do not bump versions and do not run `release.sh`: skill edits are live only after a release.

## Review Focus

Failure modes the spec implies; each has a test in the task named.

- `decision: changed` with no `proposed_target`: the miner cannot tell what the skill proposed. `record` refuses (Task 2).
- One bad row in a batch of five: nothing is filed, so a retry does not skip good rows by title (Task 2).
- Empty stdin: `record` refuses, never exits 0 as if it filed a plan (Task 2).
- The same row twice in one stdin: filed once, the second named as skipped (Task 2).
- A `source` that carries the checkout's absolute path: the root prefix is stripped; any other absolute path is refused (Task 2).
- A repository whose `layout_notes` is empty: the survey yields no `layout-note` row (Task 4).

---

### Task 1: The `layout-box` template folder

**Files:**
- Create: `codescout-companion/skills/box-layout/layout-box/readme.md`
- Test: the box is made from it by the real binary in `box-layout.test.sh` (Task 4)

**Interfaces:**
- Produces: a template folder that `codescout box new <skill dir>/layout-box --title "Layout proposals"` turns into `docs/boxes/codescout/layout/`, with the fields and enums of Global Constraints.

- [ ] **Step 1: Write the readme.** Model it on `codescout-companion/skills/tracker-hygiene/hygiene-box/readme.md` and the `fields:` enum syntax of `docs/boxes/quality/frictions/readme.md`. The frontmatter holds the keys of Global Constraints, a `summary:` of one sentence ("the proposals of the box-layout skill, each with the operator's decision, kept so that a later run can count them across projects"), and one `enum` field per enum above plus scalar fields `project`, `source`, `target`, `proposed_target`. The body says what goes in: one `proposal` per plan row, the operator's reason in one line; a `friction` is a call the skill or the binary cost, in the form of the `frictions` collection.
- [ ] **Step 2: Prove the binary accepts it.** In a temp git repo whose `.gitignore` holds `/.codescout/derived.db*`, run `codescout box new <readme's folder> --title "Layout proposals"`. Expected: it makes `docs/boxes/codescout/layout/` with no address given. Run `codescout box codescout/layout check`. Expected: `no findings`. If `box new` refuses a field shape, fix the readme, not the binary.
- [ ] **Step 3: Commit** `codescout-companion/skills/box-layout/layout-box/readme.md` by exact name.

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

### Task 3: The `check` verb of the box

**Files:**
- Create: `codescout-companion/skills/box-layout/layout-box/scripts/check.py`
- Test: `codescout-companion/skills/box-layout/layout-box/scripts/tests/test_check.py`

**Interfaces:**
- Produces: `main(argv=None) -> int`, in the shape of `codescout-companion/skills/tracker-hygiene/hygiene-box/scripts/check.py` (reads `codescout box <box> list --json`, prints `<key>: <what is wrong>`, exit 0, 1 or 2, writes nothing). Findings: a `proposal` lacks one of `project`, `finding`, `source`, `target`, `decision`, `outcome`; or its `target` starts with none of the five prefixes.

- [ ] **Step 1: Write the failing tests**, modelled on the fake and `project_with` helper of the hygiene `test_check.py`: `test_complete_proposal_has_no_finding`, `test_missing_field_is_named` (assert the key and the field name are in the line), `test_bad_target_prefix_is_a_finding`, `test_friction_entries_are_ignored`, `test_check_writes_nothing` (the fake has no write method).
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement `check.py`** by the same shape; read fields from the entry file's frontmatter the way the hygiene verb reads its body.
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** both files by exact name.

### Task 4: `box-layout/SKILL.md`, its tests, and the fixture

**Files:**
- Modify: `codescout-companion/skills/box-layout/SKILL.md`
- Create: `codescout-companion/skills/box-layout/references/execute.md`
- Modify: `codescout-companion/skills/box-layout/box-layout.test.sh`
- Create: `codescout-companion/skills/box-layout/layout-fixture.test.sh`

**Interfaces:**
- Consumes: Task 1 to 3 (the folder `layout-box`, the verb `record` and its stdin format).
- Produces: the skill text of the spec section `box-layout/SKILL.md`; the file `references/execute.md` that holds section 6's per-target rules.

- [ ] **Step 1: Write the failing structural tests** in `box-layout.test.sh` with `has` and `hasline`:
  - the text no longer holds the hand list ``(`constitution`, `issues`, `runtime`, `worklog`)``, and says the binary lists the templates (`codescout box new`);
  - when `codescout` is found: every bare word after `codescout box new ` in `SKILL.md` that does not start with `<` is a name in the output of `codescout box new` (else print `SKIP` with the reason);
  - the `Findings` table has a row `layout note` naming `layout_notes`; the plan grammar names `mv:<box>/<collection>` and `summary:<new first sentence>`;
  - a `Record` step names `record`, `decision`, `outcome`, `refused`, `none`, and says that an empty table skips `record`;
  - section 7 names `codescout box codescout/layout check`;
  - when `codescout` is found: `codescout box new <skill dir>/layout-box --title "Layout proposals"` in a temp repo makes `docs/boxes/codescout/layout/` and `codescout box codescout/layout check` prints `no findings`;
  - a pytest stanza that runs `layout-box/scripts/tests` (SKIP when pytest is absent), in the form of `tests/test-frictions-box.sh`.
- [ ] **Step 2: Write `layout-fixture.test.sh`.** In a temp git repo (with `/.codescout/derived.db*` in `.gitignore`, committed) make one collection per note shape with the real binary: `codescout box new issues bugs/bugs`, `codescout box new <recon-box folder> notes/recon`, and `codescout box new worklog a/one`, `a/two` (same placeholder summary). Assert with `jq` that `codescout box check --json` gives `.layout_notes | length == 3`, one line each containing `repeats its box name`, `is a skill's collection`, `carry the same summary`, and that `codescout box mv bugs/bugs quality/bugs` (dry run) exits 0. In a second temp repo with no such collection, assert `.layout_notes == []`. Print `SKIP` with the reason when `codescout` is not found.
- [ ] **Step 3: Run both tests.** Expected: FAIL on the new checks.
- [ ] **Step 4: Edit `SKILL.md`** by the spec: Inputs read the template list from `codescout box new` and add `layout_notes`; one Findings row `layout note` (the three note shapes and their targets, the `summary:` row per collection of the third shape, finding name `layout-note`); target choice with the one-line rule from `codescout box --json` (`boxes[].summary`); plan grammar gains `mv:` and `summary:` and the executed-row tests; Execute: `mv:` runs the dry run, shows the "by hand" places, runs `--apply`, fixes the places that cite this repository's own collection, leaves fixtures and says which, runs the printed commit line, then `codescout box check`; `summary:` edits the first sentence of the readme body and commits it; a new `Record` step before Close runs `record` once with the whole decided table and skips it when the table is empty; Close adds `codescout box codescout/layout check`; the first-run line makes the box with `codescout box new <skill dir>/layout-box --title "Layout proposals"`. Name the stdin format: JSON lines, keys as in Task 2.
- [ ] **Step 5: Meet the cap.** Move the existing bullets of section 6 for `new:`, `no-box`, `archive` and merge/refile, verbatim, to `references/execute.md`; leave one pointer line. Re-point the phrase tests that matched them to the reference file. Expected: `box-layout.test.sh` prints the size line under 12288.
- [ ] **Step 6: Run both tests.** Expected: PASS (or `SKIP` lines with a reason, never FAIL).
- [ ] **Step 7: Commit** the five paths by exact name.

### Task 5: `tracker-hygiene` D15 and `hygiene-box`

**Files:**
- Modify: `codescout-companion/skills/tracker-hygiene/SKILL.md`
- Create: `codescout-companion/skills/tracker-hygiene/references/layout-notes.md`
- Modify: `codescout-companion/skills/tracker-hygiene/hygiene-box/readme.md`
- Modify: `codescout-companion/skills/tracker-hygiene/hygiene-box/scripts/tests/test_check.py`
- Modify: `codescout-companion/skills/tracker-hygiene/tracker-hygiene.test.sh`

**Interfaces:**
- Consumes: nothing from Tasks 1 to 4.
- Produces: detector D15 in the Phase 3 table.

- [ ] **Step 1: Write the failing tests.** In `tracker-hygiene.test.sh`: the Phase 3 table holds a `D15` row with `layout-note`, `references/layout-notes.md` and `high`; the file `references/layout-notes.md` exists, says `box-layout`, and says the sweep writes no move and no record; the Phase 2 text names `codescout box check --json` and `layout_notes`; the `box new` line names `<skill dir>/hygiene-box` with no address (update the grep at line 117). In `test_check.py`: `BOX = "codescout/hygiene"` and the path `docs/boxes/codescout/hygiene/{key}.md`. Add a stanza that runs `codescout box new <hygiene-box folder> --title X` in a temp repo and asserts `docs/boxes/codescout/hygiene/` exists (`SKIP` without the binary).
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Edit.** `hygiene-box/readme.md` frontmatter gains `box: codescout` and `collection: hygiene`. Add to `SKILL.md` the row `| **D15** | layout-note | `layout_notes` of `codescout box check --json` is not empty | `references/layout-notes.md` | high |`; one Phase 2 bullet `- **Layout:** `codescout box check --json`: relay `layout_notes` as printed; the move belongs to `box-layout`.`; `D11, D13, D14 and D15 run every sweep`. Write `references/layout-notes.md`: input, the evidence pair ("declared: five default boxes; observed: <note>"), the proposed fix "run `box-layout`", and that the sweep moves nothing. Change line 63 to `codescout box new <skill dir>/hygiene-box --title "Tracker hygiene sweeps"`.
- [ ] **Step 4: Meet the cap.** The new text is about 240 bytes against 124 free; the address change frees 17. Move at least 105 more bytes of existing Phase 2 prose (the `Citation graph` bullet is the first candidate) into `references/catalog-repair.md`, leaving a one-line pointer. Re-point any phrase test that matched the moved text.
- [ ] **Step 5: Run the tests.** `bash codescout-companion/skills/tracker-hygiene/tracker-hygiene.test.sh` and `python3 -m pytest -q -p no:cacheprovider codescout-companion/skills/tracker-hygiene/hygiene-box/scripts/tests`. Expected: PASS; `SKILL.md` at most 15360 bytes. Also run `bash codescout-companion/hooks/session-start.test.sh`: it must still pass unchanged, because the hook reads both `codescout/hygiene` and `hygiene/hygiene`.
- [ ] **Step 6: Commit** the touched paths by exact name.

### Task 6: Whole-suite check

- [ ] **Step 1:** `./tests/run-all.sh`. Expected: no FAIL. Run `CS_TEST_ALL=1 ./tests/run-all.sh` if it printed a skipped suite whose reason matches this change.
- [ ] **Step 2:** `codescout box check`. Expected: no findings and `layout_notes: []`.
- [ ] **Step 3:** Tell the operator that the skill edits reach sessions only after `release.sh`; do not run it.
