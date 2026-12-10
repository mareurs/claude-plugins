# Task 1 report: box-layout text, table and fixture stanzas

Commit: `fcc276dc feat(box-layout): record rejected rows at the gate; a rejected layout note is known; the five box rules in a table` (branch feat/box-layout-rejected-notes, not pushed).

## Implemented

- Room first: the § 7 field-list paragraph (`JSON lines on stdin, one object per row ...`, 557 bytes) moved to `references/execute.md` as `## Fields of a record row`; SKILL.md keeps the pointer `The fields of a row: references/execute.md.` The five tests that read that line (stdin format, row keys, outcomes, target forms, `none` meaning) moved from `has`/`hasline` to `hasref`/`hasrefline`. Only the first was named in the brief; the others sit on the same moved line and failed RED without a repoint.
- SKILL.md § 7: `record` runs twice. After the Gate answers: the rejected and deferred rows. After Execute: every other row. "Each row is filed by one `record` call only". The first-run line (make the collection) stays before the first call. Empty table skips its call.
- SKILL.md § 4 Gate: a rejected or deferred row is filed by `record` before the plan is filed; a known note is one line `known: <note> rejected <date> [[key]]`; the operator may say `reopen`.
- SKILL.md § 1: the call `codescout box codescout/layout list --all --decision rejected --finding layout-note`, run only when `codescout box --json` lists the `codescout/layout` collection; "Without that collection no note is known, and the call is skipped."
- SKILL.md § 2: "A known note makes no plan row" with a pointer to execute.md. § 3: the rule of a box not made yet comes from the table in `references/execute.md`.
- `references/execute.md`: `## The five box rules` (table copied from `DEFAULT_BOXES`, marked "copied from codescout 0.15.0"), `## Known rejections` (definition; several collections need every one rejected; a deferred row is never known; "A rejection stands until the operator reopens it."; `--all` needed for a row closed as `mined`; title ends with `source`, key starts with the date), `## Fields of a record row`. Intro sentence updated.
- Tests: `box-layout.test.sh` (replaced the `run record once` hasline, the "default box" hasline, the RR needle -> `run record twice`; added 20+ phrase tests). `layout-fixture.test.sh` (rule-table stanza vs the real binary; known-rejections stanza with the real binary).

## RED

`bash codescout-companion/skills/box-layout/box-layout.test.sh` against the old text (tests changed, text not): `119 passed, 30 failed`. Failures included:

```
FAIL: Record: two calls, partitioned -- no single line holds all needles
FAIL: Record: the Gate call takes the rejected and deferred rows -- no single line holds all needles
FAIL: Record: a row is filed by one call only (...) -- no single line holds all needles
FAIL: Gate: a known rejection is one line, reopen turns it into a row -- no single line holds all needles
FAIL: survey: the call that reads rejections -- absent: codescout box codescout/layout list --all --decision rejected --finding layout-note
FAIL: survey: with no layout collection no note is known, and the call is skipped -- no single line holds all needles
FAIL: target choice: the rule of a box not made yet is in the table -- no single line holds all needles
FAIL: execute: the five box rules table -- absent from references/execute.md: ## The five box rules
FAIL: execute: rule row codescout / quality / knowledge / runtime / knowledge-log -- absent
FAIL: execute: the definition of known / a note of several collections ... / a deferred row is never known / a rejection stands until reopened
FAIL: execute: --all reads a row closed as mined -- no single line of references/execute.md holds all needles
FAIL: make the layout box before record -- first-run line '132', record line 'none'
```

Fixture stanza RED against the old `execute.md` (HEAD version in a scratch copy): `18 passed, 6 failed`, the 6 being `FAIL: rule table: row of box <each of five> -- no '| `x` | <rule> |' row in references/execute.md` and `FAIL: rule table rows -- found 0 rows`.

Step 6 RED proof, rule drift: in a scratch copy I cut `; the root ledger lives here.` from the `runtime` row. Output:

```
FAIL: rule table: box runtime -- table 'Read to decide what to do next.' vs binary 'Read to decide what to do next; the root ledger lives here.'
23 passed, 1 failed        (script exit 1)
```

Note: the known-rejections stanza tests the binary, not the skill text. It passes before and after; it pins the behaviour the text relies on (`--all` shows `mined`, a deferred row and another finding do not match). It cannot be RED against text.

## GREEN

```
bash codescout-companion/skills/box-layout/box-layout.test.sh      -> 149 passed, 0 failed
bash codescout-companion/skills/box-layout/layout-fixture.test.sh  -> 24 passed, 0 failed
bash codescout-companion/skills/box-layout/layout-inventory.test.sh -> 77 passed, 0 failed
bash tests/test-skill-call-legality.sh                              -> Results: 72 passed, 0 failed, 0 skipped
```

`wc -c SKILL.md`: 12253 (was 12192; limit < 12288; 35 bytes free). After the move it was 11680 before the new text.

## Files changed

Only the four named: `SKILL.md`, `references/execute.md`, `box-layout.test.sh`, `layout-fixture.test.sh` (107 insertions, 14 deletions). No binary, record.py, check.py, readme, verb or version change.

## Self-review

- The five rows equal the binary: the fixture compares each against `codescout box --json` `boxes[].summary` in a scratch repo (`codescout`, `quality`, `knowledge`, `knowledge-log` made with the `worklog` template, `runtime` from `newrepo`). All five equal `DEFAULT_BOXES`; no row of the plan's example differed.
- Real binary facts verified by hand and by the stanza: a rejected row is `open`; its key starts with the date (`2026-12-10-...`); title is `<project>: layout-note <source>`; after `close ... mined` plain `list` hides it and `list --all --decision rejected --finding layout-note` prints it with status `mined`; the deferred row and the rejected `homeless` row do not match the call.
- One-call rule: partition stated in § 7 and pinned by two tests. I dropped the sentence that explains the duplicate skip (day-bound) from SKILL.md for bytes; the existing "A row whose title ... filed today is skipped" sentence stays.
- The "reopen" rule says only "the note is a normal row of that run".

## Concerns

1. Reopen gap: the old rejected row stays filed and `--all` still lists it. A reopened note that is then deferred (or approved but not fixed) is known again in the next run. The spec says a rejection stands until reopened but gives no way to record the reopening. Not solved here (no binary or verb change allowed); maybe Task 2 or a follow-up should decide.
2. The match of a note to its rows (collection addresses from the note's text) is described in prose only; no test exercises an agent matching a multi-collection note, because the skill is phrase-tested.
3. SKILL.md has only 35 bytes of headroom.

# Fix round 1 (commit: fix(box-layout): pin the record partition; a reopen drops the rejected row)

## Important 1: the partition and `--all` tests now pin
- `box-layout.test.sh`: the Gate-call test uses the joined needles `after the Gate answers, the rejected and deferred rows` and `after Execute, every other row` (SKILL.md § 7 already held both phrases verbatim). The `--all` test uses `` `--all` is required `` with `` `mined` `` (execute.md already held the phrase).
- RED proof, scratch copy with SKILL.md swapped to `after the Gate answers, every other row; after Execute, the rejected and deferred rows.` and execute.md `--all` changed to `--all is not needed`:
```
FAIL: Record: the Gate call takes the rejected and deferred rows, Execute takes every other row -- no single line holds all needles
FAIL: execute: --all is required, it reads a row closed as mined -- no single line of references/execute.md holds all needles
```
(the other 5 fails of that run are the new dropped tests, red before the text).

## Important 2: a reopen drops the rejected row
Verified at the bytes on 0.15.0 (scratch repo, `codescout/layout` from the layout-box folder):
- `codescout box codescout/layout close <key> dropped --text reason - <<< "reopened 2026-12-10"` works; `dropped` is a terminal status of the layout box readme; it prints the git line.
- `list --all --decision rejected --finding layout-note` then prints `<key>  dropped  y: layout-note bugs/bugs`.
- **The ruling's step (c) does not hold on the real binary.** `record` of a `deferred` row with the SAME title on the SAME day prints `skipped y: layout-note bugs/bugs: a live entry has this title`. `record.py` (`live_entries`, `file_rows`) counts every entry that is not archived, terminal ones too, as blocking when its key date is today. So a same-day reopen files no new row. With the key date moved to an earlier day (git mv of the entry to a `2000-01-01-` prefix, the stand-in for a later run) the row is `filed`. I did not change record.py (not allowed) and pinned the real behaviour instead of the asserted "FILED".
- Text: execute.md § Known rejections: `A row closed `mined` still makes its note known.`; `A row with status `dropped` is not a rejection that stands: skip it.`; the call prints each row's status; on `reopen` close the rejected row `dropped` with `codescout box codescout/layout close <entry> dropped --text reason - <<< "reopened <date>"`, run the printed git line, the row files like any other; a same-day reopen files no new row (the title was filed today). The definition sentence and `A rejection stands until the operator reopens it.` are byte-identical.
- SKILL.md § 4: `On `reopen` the note is a normal row; its rejected row is closed `dropped`.` (fits).
- Tests: `hasref` for the dropped sentence and the mined sentence, `hasrefline` for the close line with `reopened <date>` and for `prints each row` + `status`, `hasline` on SKILL.md for `reopen` + `dropped`: all RED before the text (5 FAIL, output above in the run: `149 passed, 5 failed`), GREEN after. Fixture repo E (real binary): the dropped row is listed with status `dropped`; a same-day row of the same title is skipped; a later-day row (date prefix moved) is filed. The fixture stanza tests the binary, so it has no RED against text.

## GREEN
```
box-layout.test.sh       154 passed, 0 failed
layout-fixture.test.sh    27 passed, 0 failed
layout-inventory.test.sh  77 passed, 0 failed
tests/test-skill-call-legality.sh  Results: 72 passed, 0 failed, 0 skipped
wc -c SKILL.md  12267  (< 12288)
```

## Concern (needs a decision)
A same-day reopen followed by a second rejection files no new rejected row: the old row is `dropped`, the new one is skipped, so the note is not known on the next run and comes back. Cause: `record.py` blocks on any non-archived entry of the same title filed today. A fix needs a verb change (skip only non-terminal entries) or a changed rule; both outside this task.

# Fix wave 2 (final review)

Worktree /home/marius/work/claude/claude-plugins.worktrees/box-layout-rejected-notes, all commands run there.

Commits: `fix(box-layout): a run that stops at a refusal still records; pin the same-day reopen limit` (execute.md, box-layout.test.sh); `test(tracker-hygiene): pin the known: line and the relay sentence` (tracker-hygiene.test.sh).

- FIX 1: execute.md § Fields of a `record` row gained the exact sentence `A run that stops at a refusal still makes the call after Execute; a row not run gets `none`.` Not added to SKILL.md (the sentence is about 66 bytes, 12267 + 66 > 12288). RED (`bash .../box-layout.test.sh`): `FAIL: execute: a run that stops at a refusal still records -- absent from references/execute.md: A run that stops at a refusal ...` / `155 passed, 1 failed`; GREEN 156/0.
- FIX 2: `hasref 'so a reopen on the day of the rejection files no new row'`. RED in a scratch copy under the scratchpad (clause cut with sed): `FAIL: execute: a same-day reopen files no new row -- absent ...` / `155 passed, 1 failed`.
- FIX 3: two `ln_has` tests in tracker-hygiene.test.sh: `` `known: <note> rejected <date> [[key]]` `` and `relays each note that is not known as printed` (exact words checked in layout-notes.md line 13). Both pass on the real file. RED in a scratch copy (format cut to `known: <note>`, sentence to `relays every note`): `FAIL: layout-notes.md: the line format of a known note` and `FAIL: layout-notes.md: the sweep relays each note that is not known as printed`. The same copy also shows 5 unrelated FAILs (relative-path checks that break outside the repo tree); an unmutated copy shows the same 5.
- GREEN: box-layout.test.sh 156/0, layout-fixture.test.sh 27/0, tracker-hygiene.test.sh Passed 143 Failed 0, tests/test-skill-call-legality.sh 72/0. `wc -c`: box-layout/SKILL.md 12267, tracker-hygiene/SKILL.md 15194.
