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

