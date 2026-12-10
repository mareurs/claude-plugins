### Task 1: The `layout-box` template folder

**Files:**
- Create: `codescout-companion/skills/box-layout/layout-box/readme.md`
- Test: the box is made from it by the real binary in `box-layout.test.sh` (Task 4)

**Interfaces:**
- Produces: a template folder that `codescout box new <skill dir>/layout-box --title "Layout proposals"` turns into `docs/boxes/codescout/layout/`, with the fields and enums of Global Constraints.

- [ ] **Step 1: Write the readme.** Model it on `codescout-companion/skills/tracker-hygiene/hygiene-box/readme.md` and the `fields:` enum syntax of `docs/boxes/quality/frictions/readme.md`. The frontmatter holds the keys of Global Constraints, a `summary:` of one sentence ("the proposals of the box-layout skill, each with the operator's decision, kept so that a later run can count them across projects"), and one `enum` field per enum above plus scalar fields `project`, `source`, `target`, `proposed_target`. The body says what goes in: one `proposal` per plan row, the operator's reason in one line; a `friction` is a call the skill or the binary cost, in the form of the `frictions` collection.
- [ ] **Step 2: Prove the binary accepts it.** In a temp git repo whose `.gitignore` holds `/.codescout/derived.db*`, run `codescout box new <readme's folder> --title "Layout proposals"`. Expected: it makes `docs/boxes/codescout/layout/` with no address given. Run `codescout box codescout/layout check`. Expected: `no findings`. If `box new` refuses a field shape, fix the readme, not the binary.
- [ ] **Step 3: Commit** `codescout-companion/skills/box-layout/layout-box/readme.md` by exact name.

