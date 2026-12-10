### Task 1: box-layout text, table and fixture stanzas

**Files:**
- Modify: `codescout-companion/skills/box-layout/SKILL.md` (§ 1 Survey, § 2 layout-note finding, § 3 box-rule sentence, § 4 Gate, § 7 Record)
- Modify: `codescout-companion/skills/box-layout/references/execute.md` (new sections `## The five box rules` and `## Known rejections`; moved text)
- Modify: `codescout-companion/skills/box-layout/box-layout.test.sh`, `codescout-companion/skills/box-layout/layout-fixture.test.sh`

**Interfaces:**
- Produces (read by Task 2's restatement): the call above; the definition "a note is known when every collection address it names has a `layout-note` row with `decision` `rejected`"; the Gate line `known: <note> rejected <date> [[key]]`; the word `reopen`.

- [ ] **Step 1: Write the failing phrase tests in `box-layout.test.sh`** (replace the two tests that pin the old rules: the `run `record` once` hasline at "Record: whole decided table…" and the "a box not made yet has no rule" hasline; repoint the ordering test's `RR` needle to `run `record` twice`).
  - `hasline "Record: two calls, partitioned" 'run `record` twice' 'after the Gate answers' 'after Execute'`
  - `hasline "Record: the Gate call takes the rejected and deferred rows" 'the rejected and deferred rows' 'every other row'`
  - `hasline "Gate: a known rejection is one line, reopen turns it into a row" 'known: <note> rejected <date> [[key]]' 'reopen'`
  - `has 'codescout box codescout/layout list --all --decision rejected --finding layout-note' "survey: the call that reads rejections"`
  - `has 'no note is known' "survey: with no layout collection no note is known, and the call is skipped"` (write that exact phrase in the sentence that skips the call)
  - `hasline "target choice: the rule of a box not made yet is in the table" 'A box not made yet has no rule' '`references/execute.md`'`
  - `hasref '## The five box rules' "execute: the five box rules table"`; one `hasref` per row, e.g. ``'| `knowledge-log` | The log of one work stream, kept as history. |'`` (the five rows are the exact `DEFAULT_BOXES` pairs of codescout 0.15.0: `codescout`, `quality`, `knowledge`, `runtime`, `knowledge-log`).
  - `hasref 'A note is known when every collection address it names has a `layout-note` row with `decision` `rejected`' "execute: the definition of known"`; `hasref 'A deferred row is never known.'`; `hasref 'A rejection stands until the operator reopens it.'`
- [ ] **Step 2: Run `bash codescout-companion/skills/box-layout/box-layout.test.sh`.** Expected: the new tests FAIL (and the two replaced ones are gone), the rest pass.
- [ ] **Step 3: Write the text.** In `SKILL.md`: § 7 says to run `record` twice (after the Gate answers: the rejected and deferred rows; after Execute: every other row) with the first-run line (make the collection) before the first call; § 4 gets a one-line pointer to record at the Gate and the `known:` line with `reopen`; § 1 gets the call, skipped when the layout collection does not exist ("no note is known"); § 2 says a known note makes no plan row; § 3 points to the table. In `references/execute.md`: the two new sections (the table copied from `DEFAULT_BOXES` and marked "copied from codescout 0.15.0"; the definition, the deferred rule, "A rejection stands until the operator reopens it." and that a rejected title ends with its `source` and its key starts with the date). Make room by moving the § 7 field-list paragraph (`JSON lines on stdin…`) to `execute.md` and repointing its tests; keep the size under 12288.
- [ ] **Step 4: Run the test again.** Expected: all pass; `wc -c SKILL.md` < 12288.
- [ ] **Step 5: Write the failing fixture stanzas in `layout-fixture.test.sh`** (real binary, a new temp repo with `newrepo`; SKIP rules as the file's):
  - rule table: make the five default boxes with `mk` (any binary template; addresses `codescout/x`, `quality/x`, `knowledge/x`, `knowledge-log/x`; `runtime` comes from `newrepo`), read `codescout box --json | jq -r '.boxes[] | "\(.key)\t\(.summary)"'`, and assert each equals its row in `references/execute.md` (parse `| \`<box>\` | <rule> |`). Fails if a rule differs or a row is missing.
  - known rejections: make `codescout/layout` from the `layout-box` folder, run `codescout box codescout/layout record` (the way the twin-collection stanza of `box-layout.test.sh` does) with three rows: a rejected and a deferred `layout-note`, and a rejected `homeless`; assert the call above prints the rejected `layout-note` key and neither other; close that entry `mined`, commit, assert `list` without `--all` prints no entry and the call above still prints it with status `mined`.
- [ ] **Step 6: Run `bash …/layout-fixture.test.sh`.** The stanzas pass only with the table from Step 3. RED proof: break one table rule in a scratch copy and show the stanza fails.
- [ ] **Step 7: Commit** `SKILL.md`, `references/execute.md`, `box-layout.test.sh`, `layout-fixture.test.sh` by name: `feat(box-layout): record rejected rows at the gate; a rejected layout note is known; the five box rules in a table`.

