### Task 2: tracker-hygiene D15 skips known notes

**Files:**
- Modify: `codescout-companion/skills/tracker-hygiene/references/layout-notes.md`, `codescout-companion/skills/tracker-hygiene/SKILL.md` (D15 row only)
- Modify: `codescout-companion/skills/tracker-hygiene/tracker-hygiene.test.sh`

**Interfaces:**
- Consumes: Task 1's call and the definition of known (restate both here; a skill must not depend on another skill's reference path).

- [ ] **Step 1: Write the failing tests** in `tracker-hygiene.test.sh`, next to the existing D15 tests (`$LN` is `references/layout-notes.md`):
  - `grep -qF 'codescout box codescout/layout list --all --decision rejected --finding layout-note' "$LN"`
  - `grep -qF 'A known note is not a finding' "$LN"`, and `grep -qF 'does not count toward the streak' "$LN"`, and `grep -qF 'prints it as one line' "$LN"`
  - `grep -qF 'A note is known when every collection address it names has a `layout-note` row with `decision` `rejected`' "$LN"` and `grep -qF 'A deferred row is never known.' "$LN"`
  - (added after the Task 1 review) `grep -qF 'A row with status `dropped` is not a rejection that stands: skip it.' "$LN"` and `grep -qF 'A row closed `mined` still makes its note known.' "$LN"`: the call prints each row's status, a `dropped` row (closed by a reopen) does not count, a `mined` row does. Use these exact sentences, as in Task 1's `references/execute.md`.
  - `row_has D15 'a note that is not known' "the D15 row fires on a note that is not known"`
- [ ] **Step 2: Run `bash codescout-companion/skills/tracker-hygiene/tracker-hygiene.test.sh`.** Expected: the new tests FAIL.
- [ ] **Step 3: Write the text.** `layout-notes.md`: the sweep reads rejections with the call when `codescout/layout` exists (none known otherwise); a known note is printed as one line of the sweep text, is not a finding and does not count toward the streak; `layout_notes` that are all known is no finding; the definition and the deferred rule restated, and the two status sentences above (the call prints each row's status; a `dropped` row is skipped, a `mined` row counts). `SKILL.md` D15 row: Detect cell becomes "`layout_notes` of `codescout box check --json` holds a note that is not known". Keep `SKILL.md` ≤ 15360.
- [ ] **Step 4: Run the test again.** Expected: all pass (130 plus the new ones).
- [ ] **Step 5: Run every suite and put the output in the report:** `bash` the three `box-layout` shell tests, `tracker-hygiene.test.sh`, `tests/test-skill-call-legality.sh`, `tests/test-skill-frontmatter-yaml.sh`, `tests/test-skill-positional-tokens.sh`, `scripts/check-versions.sh`, and the two pytest folders in two separate runs; `wc -c` of both `SKILL.md` files against their caps.
- [ ] **Step 6: Commit** the three files by name: `feat(tracker-hygiene): D15 skips a layout note the operator rejected`.
