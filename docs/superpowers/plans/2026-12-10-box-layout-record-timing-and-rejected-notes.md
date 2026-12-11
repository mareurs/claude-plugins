# box-layout: record at the gate, rejected layout notes, the five box rules — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `box-layout` records rejected and deferred rows at the Gate, treats a rejected layout note as known, and shows the five box rules before the boxes exist; `tracker-hygiene` D15 skips known notes.

**Architecture:** Skill text and references only, no verb change. Two phrase-tested skills (`box-layout.test.sh`, `tracker-hygiene.test.sh`) plus real-binary stanzas in `layout-fixture.test.sh`. The rule table lives in `box-layout/references/execute.md`; a fixture stanza pins it to the binary.

**Tech Stack:** Markdown skills, bash tests, codescout 0.15.0 (real binary in the fixture).

**Spec:** `docs/superpowers/specs/2026-12-10-box-layout-record-timing-and-rejected-notes-design.md` (parent: `2026-12-10-box-layout-skill-default-layout-design.md`).

## Global Constraints

- `box-layout/SKILL.md` stays under 12288 bytes (12192 now: 96 free). `tracker-hygiene/SKILL.md` at most 15360 (15176 now). New rules go to `references/`. To make room, MOVE text (never delete a rule) and repoint its tests from `has`/`hasline` to `hasref`/`hasrefline`.
- The binary and the verbs (`record.py`, `check.py`, the readme) do not change.
- Plugin text states the current situation only; English; Simplified Technical English style as the existing skill text.
- Every new test fails against the text before the change (run it RED first, say so in the report). A test that pins the old rule is replaced, not kept.
- No version bump (the operator runs `release.sh`). Commit by exact names, trailer `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; `git add` explicit paths.
- The one call that reads rejections is exactly: `codescout box codescout/layout list --all --decision rejected --finding layout-note`. `--all` is required: without it a row closed as `mined` hides and its note returns (measured on 0.15.0).

## Review Focus

- A row is filed by one `record` call only: the Gate call takes `rejected`/`deferred`, the Execute call takes every other row (a run across midnight UTC must not file a row twice).
- A note that names several collections is known only when every one has a rejected row; a deferred row never makes a note known.
- A rejected row closed as `mined` still makes its note known (real binary).
- No `codescout/layout` collection yet: no note is known, and the survey skips the call (the call on a missing collection errors).
- The rule table drifts from `DEFAULT_BOXES`: a fixture stanza must fail then.

---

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
