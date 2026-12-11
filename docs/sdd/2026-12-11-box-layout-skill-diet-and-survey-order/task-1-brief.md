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

