# Task 4 report: box-layout/SKILL.md, tests, fixture

Commit: b9c2526e feat(box-layout): the skill reads layout notes, runs mv: and summary: rows, and records its decisions

## What I made
- `SKILL.md` rewritten per the spec: Inputs (templates come from `codescout box new`, adds `layout-box`; `boxes[].summary`; `check --json` with `layout_notes`), Findings row `layout note` plus the three note shapes, `mv:`/`summary:` in the plan grammar and the target-choice rule line, section 6 with `mv:` and `summary:` rows and a pointer to the reference, new section 7 `Record the decisions`, Close is now section 8 (executed-row tests for `mv:` and `summary:`, plus `codescout box codescout/layout check`), first-run line (`codescout box new <skill dir>/layout-box --title "Layout proposals"`) inside Record.
- `references/execute.md` (new): the per-target bullets of section 6 verbatim, plus the bootstrap steps of the gate.
- `box-layout.test.sh`: `hasref`/`hasrefline` helpers; phrase tests of moved text re-pointed (none deleted); new structural tests; layout-box temp-repo check; pytest stanza.
- `layout-fixture.test.sh` (new): real binary, repo A with the three note shapes, repo B with none.

## TDD Evidence
RED (after writing tests and the reference-pointing, before editing SKILL.md text):
`bash codescout-companion/skills/box-layout/box-layout.test.sh` -> `75 passed, 32 failed` (failures: moved-text tests absent from references/execute.md, hand list still present, layout note row, `summary:` grammar, Record step, Close layout check, first-run line, references/execute.md exists).
GREEN after the edits:
- `box-layout.test.sh` -> `108 passed, 0 failed`; `PASS: SKILL.md is 12262 bytes (< 12288)`
- `layout-fixture.test.sh` -> `11 passed, 0 failed` (it passes from the start: it pins the binary's behavior, not the skill text)
- `layout-inventory.test.sh` -> `77 passed, 0 failed`
- pytest `layout-box/scripts/tests` -> `53 passed`
- also green: `tests/test-skill-call-legality.sh` (72 passed), `test-skill-positional-tokens.sh`, `test-skill-frontmatter-yaml.sh` (40 passed). `tests/run-all.sh` fails only on suites that need `codescout-companion/node_modules/ws` (absent in this worktree) and `buddy/hooks/judge.env`; no box-layout suite fails.

## Real probe of `codescout box layout record`
Scratch repo: `.gitignore` with `/.codescout/derived.db*` committed, `codescout box new <abs>/layout-box --title "Layout proposals"`, box committed, then:
```
$ echo '{"finding":"layout-note","source":"docs/trackers/x.md","target":"mv:quality/bugs","decision":"approved","outcome":"done"}' | codescout box layout record
filed 2026-12-10-probe-layout-note-docs-trackers-x-md
committed 2e48cd71c1b7: 1 new file(s)        exit 0
(same again)  -> skipped probe: layout-note docs/trackers/x.md: a live entry has this title    exit 0
```
`codescout box layout record` is the working form (`codescout box codescout/layout record` works too). `record` commits what it files (no git line to run). Refusals name the valid values (`finding ... is not one of ...`, `target ... must start with one of ...`, `decision changed needs proposed_target`).

## Size of SKILL.md
Before 11104 bytes; after 12262 bytes (cap `-lt 12288`).

## Moved text
- Section 6 bullets `new:`, `no-box`, `archive` of a flat file, `archive` of a collection address, merge/refile, flat-file note -> `references/execute.md` verbatim. Section 6 keeps: the "A command that prints a git line commits nothing" rule, one pointer line, the new `mv:` and `summary:` rules, and the "A row that no run can finish" line.
- The three numbered bootstrap steps of section 4 (Gate) -> `references/execute.md`, heading "Bootstrap of the root ledger". Section 4 keeps the sentences (ask, three approvals, decline stops) and a pointer. Needed to meet the cap; the phrase tests for the diff guard, the ignore line and the order (ignore step before `box new runtime`) now read the reference file. This goes slightly beyond the ruling (which named only section 6's bullets); the gate text is otherwise unchanged.

## Self-review / concerns
- Brief says "section 7 names `codescout box codescout/layout check`"; with the new Record step the Close step is section 8 (Record is 7). The test pins `## 7. Record the decisions` before `## 8. Close the plan`. No other file cites the numbers.
- The `finding` value list and the `--project` flag: the list stays (the refusal also names them); `--project <name>` is not mentioned in SKILL.md (optional, default directory name) to meet the cap.
- `codescout box check --json` needs the root ledger (`runtime`) or returns `layout_notes: null`; the fixture makes it first.
- The fixture's note for the skill collection offers the target `codescout/recon`; the real binary text was verified.
- `codescout box codescout/layout check` prints one note "template layout-box not found; the readme is read as written" in a scratch repo (the binary looks for the template by name); the test only greps `no findings`, which still holds.
- Close says "Then, if it exists, `codescout box codescout/layout check`".
- Worktree lacks `node_modules`, so I could not run the node-based suites.

# Fix round 1

Commits: e28e8107 (verb, readme, tests: A and B), 7a752322 (skill text and tests: C to E).

## A. The plan's own target `<box>/<collection>`
- `record.py`, `check.py`: a target (and `proposed_target`) is valid when it matches `[a-z0-9][a-z0-9-]*/[a-z0-9][a-z0-9-]*` (full match) or starts with `mv:`, `new:`, `summary:`, `archive`, `no-box`. Refusal text of `record`: ``target `Knowledge patterns` must be <box>/<collection> or start with mv:, new:, summary:, archive, no-box``. `check.py` also checks `proposed_target` when set (finding text: ``proposed_target `x` is not <box>/<collection> and starts with none of ...``).
- `layout-box/readme.md`: the target sentence lists `<box>/<collection>` first.
- Tests: `test_record.py::test_existing_collection_target_is_accepted`, `::test_three_segment_or_spaced_target_is_refused` (`a/b/c`, `knowledge patterns`, `Knowledge/Patterns`, `knowledge/`, `/patterns`; also asserts the refusal lists `<box>/<collection>` and every prefix, and refuses a bad `proposed_target`); `test_check.py::test_existing_collection_target_is_accepted`, `::test_three_segment_or_spaced_target_is_a_finding`.
- Real binary, scratch repo with the layout box: `codescout box codescout/layout record` of target `knowledge/patterns` prints `filed 2026-12-10-probe2-misused-docs-a` and `committed ...`; target `Knowledge patterns` prints `NOT DONE — row 1: target `Knowledge patterns` must be <box>/<collection> or start with mv:, new:, summary:, archive, no-box`.

## B. Default project in a linked worktree
- `record.py`: `main_checkout_name(root)` runs `git -C <root> rev-parse --path-format=absolute --git-common-dir`; when the output ends with `/.git` the project is the basename of its parent; otherwise (git fails or another shape) the basename of `CODESCOUT_PROJECT`. `--project` still wins. `title_of` unchanged.
- Tests: `test_default_project_is_the_main_checkout_in_a_linked_worktree` (real `git init`, real `git worktree add`; worktree, main checkout and `--project` cases), `test_project_falls_back_when_git_fails` (non-git folder).
- Real binary from a linked worktree of the scratch repo: the entry key is `...-probe2-misused-docs-c` (the main checkout's folder name, not the worktree's).

## RED of A and B against the round-0 code (tests of this round, round-0 verbs)
```
$ python3 -m pytest -q -p no:cacheprovider layout-box/scripts/tests
FAILED test_check.py::test_existing_collection_target_is_accepted
FAILED test_check.py::test_three_segment_or_spaced_target_is_a_finding[a/b/c] [knowledge patterns] [Knowledge/Patterns]
FAILED test_record.py::test_existing_collection_target_is_accepted
FAILED test_record.py::test_three_segment_or_spaced_target_is_refused[a/b/c] [knowledge patterns] [Knowledge/Patterns] [knowledge/] [/patterns]
FAILED test_record.py::test_default_project_is_the_main_checkout_in_a_linked_worktree   (assert 'wt-feature' == 'main-repo')
11 failed, 54 passed
```
(`test_project_falls_back_when_git_fails` passes at round 0 too: it pins the fallback.)

## C. Skill text
1. Record (section 7): `target` forms include `<box>/<collection>` first; `none` is "a row not executed: rejected, deferred, cut off, or an approved flat-file `archive`".
2. Findings: "Each finding becomes at most one plan row (a same-summary note: one per collection)"; section 3: "A rejected or deferred row is not filed in the plan."
3. `mv:` rule: commit the fixed files by exact name with the paths of the printed commit line and the project's trailer, then `codescout box check`; Rules line amended to "... and the by-hand files you fixed".
4. Verified with the real binary: `codescout box codescout/layout record` and `codescout box codescout/layout check` both work; SKILL.md uses `codescout/layout` for both (one test forbids `codescout box layout record|check`).
5. Gate: "read `references/execute.md` before the first step".
6. `references/execute.md`: title "Gate, filing and execute: details", first line names section 6 targets, the bootstrap (section 4) and "A plan of today" (section 5).
- Bytes: to stay under the cap I moved verbatim the section 5 bullet on a plan of today (add refuses, edit rows, reopen call) to `references/execute.md` under "A plan of today"; section 5 keeps a pointer bullet. Its two phrase tests now read the reference (`hasrefline`). The `codescout call doc` reopen example is still scanned: `tests/test-skill-call-legality.sh` -> 72 passed, 0 failed.

## D. The anti-goal test
`hasline "Record: whole decided table, rejected and deferred rows too (the anti-goal)" 'run `record` once' 'whole decided table' 'rejected and deferred rows too'`. Proof it fails: a copy of the skill folder with the phrase changed to "approved rows only":
```
FAIL: Record: whole decided table, rejected and deferred rows too (the anti-goal) -- no single line holds all needles
118 passed, 1 failed
```
## E. Small tests
The template-word loop scans `SKILL.md` and `references/execute.md`, fails when it finds no word, and prints `PASS: the template-name check looked at 1 word(s)` (the word `runtime`). `layout-fixture.test.sh` is `100755` in git.

## RED of the text tests against the round-0 skill text (new `box-layout.test.sh` over the round-0 folder)
`107 passed, 12 failed`: plan lists approved rows only (new wording), the two same-day plan tests (reference), the verb call by address, target forms, `none` meaning, same-summary row, mv: by-hand commit, Rules amendment, gate pointer, reference title, one spelling of the collection.

## GREEN (final run)
```
bash codescout-companion/skills/box-layout/box-layout.test.sh   -> 119 passed, 0 failed; PASS: SKILL.md is 12273 bytes (< 12288)
bash codescout-companion/skills/box-layout/layout-fixture.test.sh   -> 11 passed, 0 failed
bash codescout-companion/skills/box-layout/layout-inventory.test.sh -> 77 passed, 0 failed
python3 -m pytest -q -p no:cacheprovider codescout-companion/skills/box-layout/layout-box/scripts/tests -> 65 passed
tests/test-skill-call-legality.sh -> 72 passed, 0 failed; test-skill-positional-tokens.sh -> 9 passed; test-skill-frontmatter-yaml.sh -> 40 passed
```
Concern: SKILL.md has 15 bytes of margin under the cap.

# Final-review fix wave

Commits: ecc1aca5 (verbs, pytest), 1bb5abce (box-layout text, shell tests), 9a3d8245 (tracker-hygiene), c5f6502b (spec).

## I1. `record` files by address
- `record.py` passes `collection=codescout.box.key()` (`codescout/layout`); the constant `COLLECTION` is gone. `test_files_one_entry_per_row` now asserts `sent["collection"] == "codescout/layout"`.
- `box-layout.test.sh` stanza "record files by address, commits it and check exits 0 while a/layout also exists": scratch repo with `codescout/layout` (from the layout-box folder) and `a/layout` (worklog), one JSON row into `codescout box codescout/layout record`; asserts a `filed` line, a new commit and `check` exit 0; SKIP without `codescout`.
- RED, the stanza against the pre-wave `record.py`:
  `FAIL: record with a twin collection named layout -- no 'filed' line: ... NOT DONE — codescout failed: "layout" names 2 collections (a/layout, codescout/layout)`
- GREEN: `PASS: record files by address, commits it and check exits 0 while a/layout also exists`.

## I2. an `mv:` row closes when its target exists
- `SKILL.md` section 8: "an `mv:` row, when its target collection exists (`box mv` rewrites the row's source cell to the target)". Section 7: "Take each row's `source` from the table decided at the gate, never from the filed plan." The spec (plan grammar line) says the same.
- Bytes: the rejected-candidate `not_a_box` paragraph and its code block moved verbatim to `references/execute.md` ("A rejected box candidate"); SKILL.md keeps a pointer. The three not_a_box phrase tests read the reference now.
- Tests: "Record: the source cell comes from the table decided at the gate", "Close: an mv: row is executed when its target exists; box mv rewrites its source cell", "mv: close rule does not wait for the source to go".

## I3. a box not made yet
`SKILL.md` section 3: "A box not made yet has no rule: show the template's default box (`->` in `codescout box new`)." Test "target choice: a box not made yet has no rule, show the template's default box".

## I4. no `--project` flag
- `record.py`: the parser, `Parser`, `argparse` and the flag path are gone. Any argument is refused: `NOT DONE — record takes no arguments, and `--project` was given (it has no `--project` flag)`. No project: `NOT DONE — CODESCOUT_PROJECT is not set; run the verb through `codescout box codescout/layout record``. The docstring says the verb takes no flag. SKILL.md and the readme never named the flag; a test pins that the skill text does not (`record has no --project flag in the skill text`).
- Tests: `test_project_flag_is_refused` (replaces `test_project_flag_overrides_the_default`), `test_no_project_is_refused` (text), the worktree test lost its `--project` case.
- RED: round-0 `record.py` accepted `--project other` and filed (`test_project_flag_is_refused` failed with code 0); see the pytest RED below.

## I5. D15 approve
`tracker-hygiene/references/layout-notes.md`: "What the operator's answer means: approve: the sweep entry lists the note and the operator runs `box-layout` after the sweep; Phase 5 applies nothing for D15." Test "layout-notes.md says what approve means for D15". RED against the old reference: `FAIL: layout-notes.md says what approve means for D15 -- missing`.

## M1 to M6
- M1: docstring lists the values (`test_the_docstring_lists_the_values_and_names_no_flag`).
- M2: `normalise` is `" ".join(title.casefold().split())`. Tests `test_titles_that_differ_only_in_punctuation_are_both_filed` (`a-b.md` and `ab.md` both filed; a live `a-b.md` blocks only its own row) and `test_case_and_spacing_of_a_live_title_still_match`.
- M3: `check.py` prints nothing when clean; the five `.strip() == ""` assertions in `test_check.py` are exact now.
- M4: `SKILL.md` "§ Phase 2 citation graph"; `catalog-repair.md` "(§ Comparing `counts.dangling` across sweeps)"; the old pin test now matches the new text; a test forbids "last section".
- M5: `hygiene-box --title …` in `migration.md` and `tracker-hygiene-log-template.md` (SKILL.md already had no address); a test forbids `hygiene-box codescout/hygiene`. No test pinned the old text.
- M6: the first-run line (make the box) is before the `record` line; test "the box is made (N) before the first record call (M)".
- Spec cost line: "one collection, two verbs, `record` and `check`, and one template folder".

## RED of the pytest wave (round-1 verbs against the new tests)
```
FAILED test_check.py::test_complete_proposal_has_no_finding / test_existing_collection_target_is_accepted / test_block_scalar_target_is_read_by_its_text / test_block_scalar_header_with_indent_indicator / test_friction_entries_are_ignored   (M3: a lone "\n" is printed)
FAILED test_record.py::test_files_one_entry_per_row   (I1: collection "layout")
FAILED test_record.py::test_project_flag_is_refused   (I4)
FAILED test_record.py::test_no_project_is_refused   (I4: the old text names --project)
FAILED test_record.py::test_titles_that_differ_only_in_punctuation_are_both_filed   (M2)
9 failed, 58 passed
```
RED of the box-layout text tests against the text before this wave: `119 passed, 8 failed` (not_a_box x2 now in the reference, source cell, close rule x2, default box, first-run order, reference rule). RED of tracker-hygiene (I5, M4, M5): 5 FAIL lines.

## GREEN, the whole set
```
box-layout.test.sh        127 passed, 0 failed; PASS: SKILL.md is 12192 bytes (< 12288)
layout-fixture.test.sh    11 passed, 0 failed
layout-inventory.test.sh  77 passed, 0 failed
tracker-hygiene.test.sh   Passed: 130  Failed: 0; tracker-hygiene/SKILL.md 15176 bytes (cap 15360)
tests/test-skill-call-legality.sh      72 passed, 0 failed, 0 skipped
tests/test-skill-frontmatter-yaml.sh   40 passed, 0 failed
tests/test-skill-positional-tokens.sh  9 passed, 0 failed
pytest layout-box/scripts/tests        68 passed
pytest hygiene-box/scripts/tests       11 passed
```
Concern: spec line 83 still says `none` is "a rejected or deferred row" (round 1 widened it in the skill text); not in this wave's list.
