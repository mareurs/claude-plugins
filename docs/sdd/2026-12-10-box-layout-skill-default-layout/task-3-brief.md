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

