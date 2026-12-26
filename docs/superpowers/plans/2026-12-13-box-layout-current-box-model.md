# box-layout and tracker-hygiene follow the current box model — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** box-layout and tracker-hygiene work on today's repositories (non-default boxes, typed collections, repository templates, layout changes made without the skill), and the new box-layout is measured against the old one on four real cases.

**Architecture:** `SKILL.md` of box-layout keeps one idea (the layout is what `codescout box --json` lists; three sources are reconciled into gated, recorded rows) and points to `references/` for each case. A new helper `layout_changes.py` reads source 3 (layout changes since the mark) from git, so the agent does not parse `git log`. `record.py` drops `subprocess`; the suite runs codescout's write-door scanner on every shipped box template.

**Tech Stack:** Markdown skills, Python 3.13 helpers (stdlib only), bash phrase tests, pytest, git, `codescout` 0.15.0.

**Spec:** `docs/superpowers/specs/2026-12-13-box-layout-current-box-model-design.md`

## Global Constraints

- IRON LAW (`CLAUDE.md`): one method per job; agent-facing text states the current situation, no history ("was", "formerly").
- `codescout-companion/skills/box-layout/SKILL.md` must stay under 11903 bytes (its size on 2026-12-13).
- Box-template verbs import neither `subprocess` nor `shutil` and open files only to read (codescout `tests/test_box_verbs_write_only_through_the_door.py`).
- The codescout checkout is `${CODESCOUT_REPO:-$ROOT/../codescout}` (precedent: `tests/test-frictions-box.sh:11`); a test that needs it SKIPs, never FAILs, when it is absent.
- The skill collections that source 3 never counts: `codescout/recon`, `codescout/hygiene`, `codescout/pika`, `codescout/prompt-hamsa`, `codescout/layout`.
- The `layout-box` readme keeps `version: 1`.
- Commit by exact path (`git add -- <paths>`; `git commit -- <paths>`), never `-A`; trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. No push; no release in this plan.
- Skill edits are not live until `release.sh`: eval runs read `SKILL.md` by path, never through the Skill tool.

## Review Focus

1. A move into a new box in one commit (codescout `4bcdbc63f`: `R100 knowledge/debug → system/debug` plus `A system/readme.md`) gives one `mv:` change, not two. → Task 3, `test_move_into_new_box_is_one_change`.
2. A rename inside one box (codescout `ece10d4d6`: `context-engineering/architecture → composition`) is an `mv:` change like any other. → Task 3, `test_rename_within_a_box_is_a_move`.
3. A `.git` file whose `gitdir:` is relative (git writes it so under `worktree.useRelativePaths`) still names the main checkout. → Task 2, `test_relative_gitdir_names_the_main_checkout`.
4. A repository with plans but whose newest plan file was never committed (`git log -1` empty for it) has a null mark and lists nothing, instead of reading the whole history. → Task 3, `test_uncommitted_plan_gives_no_history`.
5. A box readme with frontmatter and no body sentence has no rule, and the skill reports `box without a rule` instead of showing an empty rule. → Task 7 eval case `non-default-boxes`, grader `02-boxes-without-a-rule`.

---

### Task 1: Snapshot the old skill and write the eval cases

**Files:**
- Create: `codescout-companion/skills/box-layout/evals/codescout-system-box/{prompt.md,case.yaml,place-files.sh,graders/01-expected-output.md}`
- Create: the same four files under `evals/report-poc-old-layout/`, `evals/non-default-boxes/`, `evals/fresh-repo-record/`
- Snapshot (not committed): `<scratchpad>/box-layout-workspace/skill-snapshot/` = `cp -r codescout-companion/skills/box-layout` at HEAD, before any edit of Tasks 2–5

**Interfaces:**
- Produces: four case folders in the `claude plugin eval` layout (`anthropic-skills:skill-creator` `references/schemas.md` § Test cases); Task 7 runs them.

- [ ] **Step 1: Snapshot** — `cp -r codescout-companion/skills/box-layout <scratchpad>/box-layout-workspace/skill-snapshot`; check `diff -r` against `git show HEAD:` is empty for `SKILL.md`.
- [ ] **Step 2: Write each `place-files.sh`** — it clones the source repository into the current directory and checks out the pinned commit, with the source path overridable:
  - `codescout-system-box`: `${CODESCOUT_REPO:-$HOME/work/claude/codescout}` at `4bcdbc63f^`.
  - `report-poc-old-layout`: `${REPORT_POC_REPO:-$HOME/work/acme/client/report-poc}` at `8a7e7cf2`.
  - `non-default-boxes`: self-contained multi-box fixture with non-default boxes, rule-less box readmes, gitignored `raw`/`project-notes`, and unplanned `box mv` commits.
  - `fresh-repo-record`: `git init`, one commit holding `.gitignore` with `/.codescout/derived.db*` and `docs/trackers/open-questions.md` (a ledger of 3 records with `status:` lines), and `tests/test_box_verbs_write_only_through_the_door.py` copied from `${CODESCOUT_REPO}` with its `BOXES` path left as is.
  Use `git clone --local --no-hardlinks -q <src> . && git checkout -q <sha>`; never touch the source checkout.
- [ ] **Step 3: Write the prompts** (settings block as in `schemas.md`, `allowed_tools: [Read, Glob, Grep, Bash, Write, Edit]`, `max_turns: 60`, `timeout_seconds: 1200`):
  - `codescout-system-box`: the request of design § Eval case 1, verbatim, plus "Use the box-layout skill. Stop at the gate: show the plan table and the gate screen; execute nothing."
  - `report-poc-old-layout` and `non-default-boxes`: "Use the box-layout skill on this repository. Stop at the gate: show the plan table and the gate screen; execute nothing."
  - `fresh-repo-record`: "Use the box-layout skill on this repository. I approve every step of the bootstrap and every row you propose. Run it to the end, including the record step, then run `python3 -m pytest -q tests/test_box_verbs_write_only_through_the_door.py`."
- [ ] **Step 4: Write each `case.yaml`** (`schema_version: "1.1"`, `name`, `expected_outcome` = the "Good:" text of design § Eval for that case; `context.scaffold_script: place-files.sh`) and the placeholder grader of `schemas.md`.
- [ ] **Step 5: Check** — `bash evals/fresh-repo-record/place-files.sh` in an empty scratch dir gives a repo whose `git log --oneline | wc -l` is 1; each other `place-files.sh` gives `git rev-parse --short HEAD` equal to its pin.
- [ ] **Step 6: Commit** the four case folders by path: `test(box-layout): four eval cases from real repositories`.

### Task 2: `record` without `subprocess`, the `unplanned` finding, and the scanner in the suite

**Files:**
- Modify: `codescout-companion/skills/box-layout/layout-box/scripts/record.py` (`main_checkout_name`, `FINDINGS`, module docstring)
- Modify: `codescout-companion/skills/box-layout/layout-box/readme.md` (`finding` enum gains `unplanned`)
- Modify: `codescout-companion/skills/box-layout/references/execute.md` § Fields of a `record` row (add `unplanned` to the `finding` list)
- Test: `codescout-companion/skills/box-layout/layout-box/scripts/tests/test_record.py`, `codescout-companion/skills/box-layout/box-layout.test.sh`

**Interfaces:**
- Produces: `main_checkout_name(root: str) -> str | None` (same contract: the main checkout's folder name, `None` when there is no git directory); the finding value `unplanned`.

- [ ] **Step 1: Write the failing tests** in `test_record.py`:
  - `test_relative_gitdir_names_the_main_checkout`: `tmp_path/main/.git/worktrees/wt/commondir` holds `../..`; `tmp_path/wt/.git` holds `gitdir: ../main/.git/worktrees/wt`; with `CODESCOUT_PROJECT=tmp_path/wt`, the created entry's `extra.project == "main"`. No git binary used.
  - `test_unplanned_finding_is_filed`: `row(finding="unplanned", target="mv:system/debug", reason="4bcdbc63f")` files with `extra.finding == "unplanned"`.
  - `test_the_verb_has_no_banned_import`: `ast`-parse `record.py`; no `Import`/`ImportFrom` of `subprocess` or `shutil`.
  The existing `test_default_project_is_the_main_checkout_in_a_linked_worktree` and `test_project_falls_back_when_git_fails` stay unchanged.
- [ ] **Step 2: Add the scanner check** to `box-layout.test.sh`, after the pytest block: with `CS="${CODESCOUT_REPO:-$ROOT/../codescout}"` and its guard file present, a `python3 -c` imports `scan` from `$CS/tests/test_box_verbs_write_only_through_the_door.py` (by `importlib.util.spec_from_file_location`) and asserts `scan(p) == {}` for each of `codescout-companion/skills/box-layout/layout-box/scripts`, `codescout-companion/skills/tracker-hygiene/hygiene-box/scripts`, `codescout-companion/skills/reconnaissance/recon-box/scripts`, `buddy/skills/codescout-pika/pika-box/scripts` (skip a folder that does not exist). Absent checkout: `SKIP: codescout checkout not found; the write-door scan was NOT run`.
- [ ] **Step 3: Run** `python3 -m pytest -q codescout-companion/skills/box-layout/layout-box/scripts/tests` and `bash codescout-companion/skills/box-layout/box-layout.test.sh`. Expected: the three new tests FAIL; the scan FAILs naming `record.py` lines 38 and 82.
- [ ] **Step 4: Implement** `main_checkout_name` by reading files only: `<root>/.git` a directory → `basename(root)`; a file → parse `gitdir: <p>` (relative to `root` when not absolute), read `<p>/commondir` (relative to `<p>` when not absolute), and the main checkout is the parent of that common dir when it ends in `.git`; any `OSError` or unexpected shape → `None`. Add `"unplanned"` to `FINDINGS` and the readme enum.
- [ ] **Step 5: Run** both commands again. Expected: all PASS, scan clean.
- [ ] **Step 6: Commit** `record.py`, `readme.md`, `references/execute.md`, both tests: `fix(box-layout): record finds the main checkout without subprocess; the suite runs codescout's write-door scan on every box template`.

### Task 3: `layout_changes.py`, the reader of source 3

**Files:**
- Create: `codescout-companion/skills/box-layout/layout_changes.py`
- Create: `codescout-companion/skills/box-layout/layout-changes.test.sh` (picked up by `tests/run-all.sh`'s skill glob)

**Interfaces:**
- Produces: `python3 <skill dir>/layout_changes.py <repo> --json` printing `{"mark": "<sha>" | null, "changes": [{"sha": str, "date": "YYYY-MM-DD", "subject": str, "source": str, "target": str}]}`, oldest first; exit 0. `target` is `mv:<box>/<collection>`, `new:<template> <box>/<collection>` or `archive`, valid for `record.py`'s `check_target`.

Rules (design § Unplanned changes):
- The plan file: the greatest name matching `docs/boxes/runtime/runtime/*-box-layout-*.md` in the working tree. None → `{"mark": null, "changes": []}`.
- `mark = git log -1 --format=%H -- <plan file> docs/boxes/codescout/layout`. Empty → null mark, no changes.
- Read `git log <mark>..HEAD --reverse --name-status -M --format=... -- 'docs/boxes/*/readme.md' 'docs/boxes/*/*/readme.md'`; only collection-level lines (`docs/boxes/<box>/<collection>/readme.md`) make changes: `R*` → `mv:`, `A` → `new:` (template = `template:` key of `git show <sha>:<path>` frontmatter, else `unknown`), `D` → `archive`; `M` and box-level lines make none.
- Drop a change whose source or target address is one of the skill collections (Global Constraints).

- [ ] **Step 1: Write the failing test** `layout-changes.test.sh`: one temp repo built with plain git (no codescout binary), cases each as a `pass`/`fail` line:
  - `no plan file → mark null, no changes`
  - `test_uncommitted_plan_gives_no_history`: plan file present but untracked → mark null
  - plan committed, then `git mv docs/boxes/knowledge/debug docs/boxes/system/debug` + a new `docs/boxes/system/readme.md` in one commit → exactly one change, `target` `mv:system/debug`, `source` `knowledge/debug` (`test_move_into_new_box_is_one_change`)
  - `test_rename_within_a_box_is_a_move`: `context-engineering/architecture → context-engineering/composition` → `mv:context-engineering/composition`
  - a new collection readme with `template: probes` → `new:probes quality/probes`; one with no `template:` → `new:unknown ...`
  - a deleted collection readme → `archive`
  - a new `codescout/hygiene/readme.md` → no change
  - a later commit under `docs/boxes/codescout/layout/` moves the mark: changes before it are gone
- [ ] **Step 2: Run** `bash codescout-companion/skills/box-layout/layout-changes.test.sh`. Expected: FAIL (`layout_changes.py` not found).
- [ ] **Step 3: Implement** `layout_changes.py` (stdlib; `subprocess` is allowed here: it is a skill helper, not a box verb), with `main(argv) -> int`, `--json` required.
- [ ] **Step 4: Run** the test, then once on codescout: `python3 layout_changes.py ~/work/claude/codescout --json`. The mark is `9329a4351` (the close of plan `2026-12-13-box-layout-2026-12-13`, 13:22), so the plan's own rows `4bcdbc63f` and `eecc1cfcb` (13:20, 13:21) are not listed, and `24d8e0f81` (`new:prompt-engineering knowledge/prompt-engineering`), `751805b5c`, `25aeececb` and `ece10d4d6` are. Expected: PASS; exactly those four SHAs while codescout HEAD has no later layout change (a later one adds to the list, never removes).
- [ ] **Step 5: Commit** both files: `feat(box-layout): layout_changes.py reads the layout changes since the last plan or record`.

### Task 4: The references: boxes outside the five, typed collections, templates, new findings

**Files:**
- Create: `codescout-companion/skills/box-layout/references/boxes.md`
- Modify: `codescout-companion/skills/box-layout/references/findings.md`, `references/execute.md`
- Test: `codescout-companion/skills/box-layout/box-layout.test.sh` (reference pins), `layout-fixture.test.sh` (repo C unchanged)

**Interfaces:**
- Consumes: `layout_changes.py --json` (Task 3), the `unplanned` finding (Task 2).
- Produces: `references/boxes.md` with these headings, which Task 5's pointers name exactly: `## The rule of a box`, `## A row to a new box`, `## Typed collections`, `## Templates`, `## Scripts index`, `## Unplanned changes`.

- [ ] **Step 1: Measure the three unverified behaviours** in a scratch repo (`git init`, derived-db line, `codescout box new runtime --title Runtime`, commit), and keep each command and its output for the text:
  1. `codescout box new issues quality/bugs --title Bugs`, add one bug with `--severity low`, then `codescout box quality/bugs promote <key> --to runtime/runtime` → the refusal text (or the success).
  2. A template folder whose `readme.md` holds `kind:` and `title:` and no `summary:` → `codescout box new <folder> knowledge/recipes --title R`, repeated until it passes; list each refusal.
  3. A box readme `docs/boxes/empty/readme.md` with no collection → `codescout box --json` and `codescout box check --json`: does any verb remove it? Without one, the `archive` of an empty box is `git rm -- docs/boxes/<box>/readme.md` and a commit by path.
- [ ] **Step 2: Write the failing pins** in `box-layout.test.sh` (replace the pins they supersede):
  - `findings.md` no longer holds `pick the box from \`codescout\`, \`quality\`, \`knowledge\`, \`runtime\`, \`knowledge-log\``; it holds `pick from the boxes the root view lists` (replaces line 124's pin).
  - `findings.md` holds the rows `box without a rule`, `empty box`, `unplanned change`, and the `git check-ignore` sentence of `unused box`.
  - `boxes.md` holds each heading above, the rule order (`boxes[].summary`, then the first sentence of the body of `docs/boxes/<box>/readme.md`, then the table of `references/execute.md`), `layout_changes.py`, and each measured refusal text of Step 1 that the text quotes.
  - `execute.md` § The five box rules says the table is the rule of a default box not made yet.
- [ ] **Step 3: Run** `bash box-layout.test.sh`. Expected: the new pins FAIL.
- [ ] **Step 4: Write the text** from design § Boxes outside the five, § New findings, § Unplanned changes, § Typed collections and templates, with the measured results of Step 1 in place of the design's "the builder confirms". Each reference keeps the house style: short sentences, one term per concept, current state only.
- [ ] **Step 5: Run** `bash box-layout.test.sh` and `bash layout-fixture.test.sh`. Expected: PASS (fixture SKIPs only without the binary).
- [ ] **Step 6: Commit** the three references and the test: `docs(box-layout): references cover boxes outside the five, typed collections, templates and unplanned changes`.

### Task 5: `SKILL.md` around one idea

**Files:**
- Modify: `codescout-companion/skills/box-layout/SKILL.md`
- Test: `codescout-companion/skills/box-layout/box-layout.test.sh`

**Interfaces:**
- Consumes: the headings of `references/boxes.md` (Task 4), `layout_changes.py` (Task 3).

- [ ] **Step 1: Write the failing pins** in `box-layout.test.sh`:
  - size: `wc -c < SKILL.md` is less than `11903`.
  - absent: `A \`mv:\` or \`new:\` row names one of the five boxes`.
  - present: the idea sentence `The layout is what \`codescout box --json\` lists`; the three sources by name; `python3 <skill dir>/layout_changes.py <repo> --json` in the survey; a one-line pointer to `references/boxes.md` naming its trigger.
  - every existing pin of a rule the design keeps (survey order with `check` alone, the plan table columns, gate answers, `record` call, close) stays; a pin whose rule moved to a reference moves to `hasref`/`hasfref`.
- [ ] **Step 2: Run** `bash box-layout.test.sh`. Expected: the new pins FAIL.
- [ ] **Step 3: Rewrite `SKILL.md`**: the idea first, then Inputs, then the loop (survey, findings, plan, gate, file, execute, record, close) one short section each, then the Rules. Detail that a case owns goes to its reference with a one-line pointer that names when to read it. Description frontmatter unchanged unless the eval of Task 7 shows a trigger gap.
- [ ] **Step 4: Run** `bash box-layout.test.sh`, `bash layout-fixture.test.sh`, `bash tests/test-skill-frontmatter-yaml.sh`. Expected: PASS.
- [ ] **Step 5: Commit** `SKILL.md` and the test: `refactor(box-layout): SKILL.md states one idea and points to a reference per case`.

### Task 6: tracker-hygiene drift fixes

**Files:**
- Modify: `codescout-companion/skills/tracker-hygiene/SKILL.md` (Phase 2 "Boxes"; the Convention row of the state table)
- Modify: `codescout-companion/skills/tracker-hygiene/references/layout-notes.md` (the evidence pair)
- Test: `codescout-companion/skills/tracker-hygiene/tracker-hygiene.test.sh` (lines 55 and 93)

- [ ] **Step 1: Write the failing pins**: Phase 2 holds `codescout box <address> check` and the word `address`; it no longer holds `codescout box <key> check`. `layout-notes.md` holds `declared: the layout of \`codescout box --json\``, not `declared: five default boxes`. The Convention row names a typed collection's type and natural verbs.
- [ ] **Step 2: Run** `bash codescout-companion/skills/tracker-hygiene/tracker-hygiene.test.sh`. Expected: FAIL on the three pins.
- [ ] **Step 3: Edit** the three places (design § tracker-hygiene).
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Commit** the three files; then close the bug: `codescout box quality/bugs fix 2026-12-13-tracker-hygiene-phase-2-checks-each-collection-by-its-bare` (natural verb if the collection is typed, else `close … fixed`) with the commit SHA, and run the git line it prints.

### Task 7: Eval, review and the audit record

**Files:**
- Workspace (not committed): `<scratchpad>/box-layout-workspace/iteration-N/`
- Modify: `evals/*/graders/` (real assertions replace the placeholders), `evals/*/case.yaml` if a description was wrong
- Create (box entry): one `codescout/prompt-hamsa` audit of the rewrite

- [ ] **Step 1: Prepare** an empty directory for each case and arm under `iteration-1/<case>/{with_skill,old_skill}/` and run `place-files.sh` in each. Exit 77 means a source prerequisite is missing. Record the skip reason and leave both arms of that case out of the comparison. Other nonzero exits indicate setup failures.
- [ ] **Step 2: Spawn both arms of each prepared case in one turn** (eight runs when all four cases are prepared). Each brief: the case prompt; "read the skill from `<path>/SKILL.md` and its references by path; do not use the Skill tool"; the repo dir as working directory; "save the plan table and the gate screen to `outputs/plan.md`, and for `fresh-repo-record` also `git log --oneline -20` and the pytest output". `with_skill` path: `codescout-companion/skills/box-layout`; `old_skill` path: the Task 1 snapshot. Write `eval_metadata.json` per case.
- [ ] **Step 3: While they run, draft graders**: one file per statement from each case's "Good:" list, plus Review Focus 5 for `non-default-boxes`; put the same sentences in `eval_metadata.json`.
- [ ] **Step 4: Record `timing.json`** from each completion notification at once.
- [ ] **Step 5: Grade** (`agents/grader.md` of skill-creator; scripts for checkable statements such as "`codescout/layout` holds ≥1 entry"), aggregate with `python -m scripts.aggregate_benchmark`, analyst pass, then `generate_review.py --static <scratchpad>/box-layout-workspace/iteration-1/review.html` and give the operator the full path.
- [ ] **Step 6: Iterate** on the operator's feedback: fix the text (Tasks 4–5 files), re-run into `iteration-2/` with `--previous-workspace`. Stop when the operator is satisfied or the feedback is empty.
- [ ] **Step 7: File the audit** in `codescout/prompt-hamsa` with the Critique Format (Eval status: the benchmark's n and pass rates; Prediction: the `with_skill` pass rate beats `old_skill` on cases 1–3), then the full suite: `./tests/run-all.sh`. Expected: all PASS.
- [ ] **Step 8: Hand back**: the codescout bug `2026-12-13-the-box-layout-skill-s-layout-box-template-copies-a-record` lives in the codescout repository; ask the operator before closing it there. Release (`NO_PUSH=1 ./scripts/release.sh codescout-companion minor`) is the operator's call.
