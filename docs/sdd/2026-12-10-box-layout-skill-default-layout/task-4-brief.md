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

