# box-layout `SKILL.md` diet and survey order — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Free about 1500 bytes in `box-layout/SKILL.md` by moving four per-finding paragraphs to `references/findings.md`, then make the survey run `codescout box check --json` first so it writes nothing before the root-ledger bootstrap.

**Architecture:** Text moves word for word with tests repointed to the reference; then a survey reorder, pinned by phrase tests and by a real-binary stanza on a repository with no root ledger.

**Tech Stack:** Markdown skills, bash tests, codescout 0.15.0 (real binary in the fixture).

**Spec:** `docs/superpowers/specs/2026-12-11-box-layout-skill-diet-and-survey-order-design.md`.

## Global Constraints

- `codescout-companion/skills/box-layout/SKILL.md` stays under 12288 bytes (12267 now); the cap stays and is checked by `box-layout.test.sh:56`. Move text, never delete a rule; a moved paragraph is copied word for word.
- The binary, `record.py`, the row format and `layout-box/readme.md` do not change. `tracker-hygiene` is not touched. No version bump (the operator runs `release.sh`).
- Plugin text states the current situation only; English; Simplified Technical English as the existing skill text.
- Every new test fails against the text before the change (RED first, shown in the report). A test that pins an old rule is replaced, not kept. A test that read the moved text from `SKILL.md` is repointed to the new file, with the same words.
- Commit by exact names, trailer `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; `git add` explicit paths. Pass the worktree directory as cwd/workspace to every command (earlier implementers wrote into the main checkout by mistake).

## Review Focus

- No rule is lost in the move: a byte comparison of the four paragraphs before (`git show <base>:…/SKILL.md`) and after (`references/findings.md`).
- Every moved paragraph keeps a test that fails when its words change.
- With no root ledger, no survey call writes before the bootstrap (the stanza reads `git status --short` after each call).
- The Gate's bootstrap condition and § 1 use the same test (`not_done`), and the first-run line of § 7 still comes before the first `record` call.
- `SKILL.md` stays under 12288 after the survey edit.

---

### Task 1: Move four § 2 paragraphs to `references/findings.md`

**Files:**
- Create: `codescout-companion/skills/box-layout/references/findings.md`
- Modify: `codescout-companion/skills/box-layout/SKILL.md` (§ 2: the four paragraphs after the detector table)
- Modify: `codescout-companion/skills/box-layout/box-layout.test.sh`

**Interfaces:**
- Produces: `references/findings.md` (read by Task 2 only as a size reference); the free bytes in `SKILL.md`.

- [ ] **Step 1: Write the failing tests.** In `box-layout.test.sh` add `FREF="$(dirname "$SKILL")/references/findings.md"` and helpers `hasfref`/`hasfrefline` like `hasref`/`hasrefline` (read how those two are defined at lines 21-28 and copy them for `$FREF`). Repoint each test that reads moved text, same words: line 65 (bug-file folder row), lines 80 and 96 (precedence), line 178 (the three layout-note shapes and `layout-note`), line 317 (check what it pins; it may stay on `SKILL.md` because its sentence "Each finding becomes at most one plan row (a same-summary note: one per collection)" is above the table), and any other test that greps `SKILL.md` for a phrase of the four paragraphs: `grep` the test files of `codescout-companion/skills/box-layout/` for each paragraph's words before you cut. Add one test that § 2 of `SKILL.md` points to the file: ``has '`references/findings.md`' "findings: the per-finding detail is in references/findings.md"``.
- [ ] **Step 2: Run `bash codescout-companion/skills/box-layout/box-layout.test.sh`.** Expected: the repointed tests and the pointer test FAIL (the file does not exist), the rest pass.
- [ ] **Step 3: Create `references/findings.md`** with a one-line title and the four paragraphs exactly as they stand in `SKILL.md` § 2 now, in the same order: (1) "A known note makes no plan row …" through "… the operator writes the sentence at the gate."; (2) "The `bug-file` rows of one folder …"; (3) "Precedence: …"; (4) "A `new:` row for a box candidate …". In `SKILL.md` § 2 delete the four paragraphs and put one pointer line after the table, naming `references/findings.md` and its content (layout notes, bug folders, `archive` precedence, `Grown from`); keep the sentence "A known note makes no plan row (`references/execute.md`, "Known rejections")." in `SKILL.md` if bytes allow.
- [ ] **Step 4: Run the test again; run `wc -c SKILL.md`.** Expected: all pass; the size is about 10700 to 10900 (report the number).
- [ ] **Step 5: Run `bash …/layout-fixture.test.sh`, `…/layout-inventory.test.sh`, `tests/test-skill-call-legality.sh`.** All pass.
- [ ] **Step 6: Commit** `references/findings.md`, `SKILL.md`, `box-layout.test.sh` by name: `refactor(box-layout): per-finding detail moves to references/findings.md`.

### Task 2: The survey runs `codescout box check --json` first

**Files:**
- Modify: `codescout-companion/skills/box-layout/SKILL.md` (§ 1 Survey, the first sentences of the survey; § 4 Gate's last paragraph)
- Modify: `codescout-companion/skills/box-layout/box-layout.test.sh`, `codescout-companion/skills/box-layout/layout-fixture.test.sh`

**Interfaces:**
- Consumes: Task 1's free bytes (about 1500).

- [ ] **Step 1: Write the real-binary stanza first** (repo F in `layout-fixture.test.sh`, after repo E; SKIP rules as the file's; use `git init` plus one commit, not `newrepo`, because `newrepo` makes the root ledger). Run, in this order, each in a fresh copy of the repository: `codescout box check --json`, `codescout box --json`, `codescout box new`, `codescout box`; after each read `git status --short` and the exit code. Assert: `codescout box check --json` answers JSON with `done` false and a `not_done` text that names the root ledger, and `git status --short` is empty. Print which calls changed the tree (do not assert them yet). Run the file. Expected: the `check` assertion PASSES (it pins the binary the text relies on); the report names every call that wrote. If `codescout box check --json` wrote into the tree, STOP and report NEEDS_CONTEXT with the output.
- [ ] **Step 2: Write the failing phrase tests** in `box-layout.test.sh`: replace the test at line 62 (`The survey writes nothing to the project tree`) with tests for the new § 1 sentences, with needles that name the first call and what the binary writes (use the stanza's result for which calls write), e.g. `hasline "survey: check --json runs first and stops on not_done" 'codescout box check --json' 'not_done' 'bootstrap'` and a test that the Gate's bootstrap condition uses `not_done` (`hasline "gate: the bootstrap is asked when check answers not_done" 'not_done' 'bootstrap'`). Keep the ordering tests (first-run line before the first `record`) passing.
- [ ] **Step 3: Run `bash …/box-layout.test.sh`.** Expected: the new tests FAIL, the rest pass.
- [ ] **Step 4: Write the text in `SKILL.md`.** § 1: the bash block lists `codescout box check --json` first (before `codescout box --json`); a sentence says: when it answers `done:false` with `not_done` (no root ledger), stop the survey and go to the bootstrap of section 4, then start the survey again; line 21 states which calls write into the tree and what (from Step 1: `.gitignore`, `.codescout/`, `docs/`, uncommitted). § 4: the bootstrap is asked "when `codescout box check --json` answers `not_done`" in place of "when the repository has no `runtime` collection". Keep `SKILL.md` under 12288.
- [ ] **Step 5: Add the writes to the stanza as assertions** for the calls Step 1 found (so a binary that stops writing fails the stanza and the text can change). RED proof: break one needle in a scratch COPY of the files in a temp dir and show a test fails.
- [ ] **Step 6: Run every suite** and put the output in the report: the three `box-layout` shell tests, `tracker-hygiene.test.sh`, `tests/test-skill-call-legality.sh`, `tests/test-skill-frontmatter-yaml.sh`, `tests/test-skill-positional-tokens.sh`, `scripts/check-versions.sh`, the pytest folders of `layout-box` and `hygiene-box` in two separate runs; `wc -c` of both `SKILL.md` files.
- [ ] **Step 7: Commit** `SKILL.md`, `box-layout.test.sh`, `layout-fixture.test.sh` by name: `fix(box-layout): the survey runs check first and stops before the root-ledger bootstrap`.
