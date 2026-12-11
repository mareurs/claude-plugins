# Task 1 report: move four section 2 paragraphs to references/findings.md

Commit: f0698f73 `refactor(box-layout): per-finding detail moves to references/findings.md` (worktree branch refactor/box-layout-diet, base 3405b7c2). Not pushed.

## Implemented

- New `codescout-companion/skills/box-layout/references/findings.md` (1483 bytes): title `# Findings: per-finding detail`, one sentence "This file holds the per-finding detail of section 2 of `SKILL.md`.", then the four paragraphs word for word, same order, blank line between.
- `SKILL.md` section 2: the four paragraphs deleted; one pointer line after the detector table:
  "The detail of each finding is in `references/findings.md`: layout notes, the `bug-file` folder row, `archive` precedence, the `Grown from` line. Read it before you plan such a row. A known note makes no plan row (`references/execute.md`, "Known rejections")."
  The sentence above the table ("Each finding becomes at most one plan row (a same-summary note: one per collection)...") and the table are untouched.
- `box-layout.test.sh`: `FREF` variable, helpers `hasfref`/`hasfrefline` (modelled on `hasref`/`hasrefline`), repointed tests, new tests (below).

## Grep list (test files of box-layout/ and tests/, words of the four paragraphs)

`box-layout.test.sh` (only file that reads SKILL.md for moved text):
- line 65 (`bug-file` one plan row): REPOINTED to findings.md
- line 80 (precedence, archive set): REPOINTED
- line 81 (`no-box` is the plan's verdict, script never prints it): REPOINTED (found by grep; the brief did not list it; it is in paragraph 3)
- line 82 (promote <entry> ... one call per entry): REPOINTED (also not in the brief; paragraph 4)
- line 96 (precedence, gate may override archive): REPOINTED
- line 178 (three layout-note shapes + `layout-note`): REPOINTED
- line 144 (`same box` absent) and 145 (`codescout box promote <entry>` absent): negative greps over `$SKILL $REF`; `$FREF` added so the new file is covered too
- line 294 (`A known note makes no plan row` + `references/execute.md`): STAYS on SKILL.md; the sentence is kept in the pointer line (see choice below)
- line 317 (`Each finding becomes at most one plan row` + `same-summary note`): STAYS on SKILL.md; the sentence is above the table
- lines 138, 139, 143, 158, 292, 304: read `references/execute.md` or other SKILL.md text (not moved); no change
`layout-fixture.test.sh` (lines 51-124) and `layout-inventory.test.sh` (97-197): the words `layout-note`, `repeats its box name`, `idle-no-reader`, `terminal-status`, `bug-file` there are asserted against binary or script output, not against SKILL.md; no change.
`tests/`: only `tests/lib/tracker-migration-fixture.sh:128` (`"box-layout"` topic in a fixture) and `tests/scenarios/migrating-trackers.md` (prose); neither reads box-layout SKILL.md. Other skills' tests (`migrating-trackers.test.sh`, `tracker-hygiene.test.sh`) only name `box-layout` in their own text. No hit needs a change.

## RED (before findings.md existed and before the cut)

Command: `bash codescout-companion/skills/box-layout/box-layout.test.sh`
Result: `150 passed, 23 failed`. Failures: the six repointed tests ("the live bug files of one folder are one plan row", "precedence: archive set beats shape document", "no-box is the plan's verdict...", "candidate topic entries move with promote", "precedence: the gate may override archive", "layout note: the three shapes and the finding name") each `no single line of references/findings.md holds all needles`; the pointer test `findings: the per-finding detail is in references/findings.md -- absent: `references/findings.md``; "references/findings.md exists -- absent"; "findings title"; "findings.md says what it holds"; the four "moved, not copied" tests (`make ONE plan row`, `Precedence:`, `**Grown from:**`, `repeats its box name` -- still in SKILL.md); and the nine new `findings.md:` pin tests.

## GREEN

Same command after the move: `173 passed, 0 failed`.

## Byte-comparison proof

Lines 53, 55, 57, 59 of `git show 3405b7c2:.../SKILL.md` extracted (4 lines, 1380 bytes). For each, `grep -cxF -- "<line>"`:
- para 1 (A known note ...): findings.md 1, new SKILL.md 0
- para 2 (The `bug-file` rows ...): findings.md 1, new SKILL.md 0
- para 3 (Precedence: ...): findings.md 1, new SKILL.md 0
- para 4 (A `new:` row ...): findings.md 1, new SKILL.md 0
`sed -n '5,$p' findings.md | grep -v '^$' | diff - <extracted>` printed nothing (IDENTICAL). The rest of SKILL.md is byte-identical to the base: `git show 3405b7c2:SKILL.md | sed '53,60d'` equals the new file with the pointer line and its blank line (lines 53-54) removed (REST-IDENTICAL). `git diff` of SKILL.md shows only the four deleted paragraphs and the one added pointer line.

## Mutation proof (scratch copy under the session scratchpad, deleted afterwards; the worktree was never mutated)

Changed words in a copy of `findings.md`, ran the copied test file:
- `pick the box from` -> `choose the box from`: FAIL "findings.md: repeats its box name, pick the box from the five" (172/1)
- `make ONE plan row` -> `make a plan row`: FAIL "the live bug files of one folder are one plan row" (172/1)
- `Precedence: a script row` -> `Priority: a script row`: FAIL "precedence: archive set beats shape document" and "precedence: the gate may override archive" (171/2)
- `one call per entry` -> `one call`: FAIL "candidate topic entries move with promote" (172/1)
- unmutated copy: 173 passed, 0 failed.
So each of the four paragraphs has a test that fails when its words change.

## Suite outputs (all exit 0, none skipped)

- `box-layout.test.sh`: 173 passed, 0 failed
- `layout-fixture.test.sh`: 27 passed, 0 failed
- `layout-inventory.test.sh`: 77 passed, 0 failed
- `tests/test-skill-call-legality.sh`: Results: 72 passed, 0 failed, 0 skipped
- `tests/test-skill-frontmatter-yaml.sh`: Results: 40 passed, 0 failed
- `tests/test-skill-positional-tokens.sh`: 9 passed, 0 failed

## Size

`wc -c SKILL.md`: 11143 (was 12267; cap 12288 unchanged; 1145 bytes free). The brief expected about 10700-10900; I am about 250-450 bytes above that because the pointer line is longer (read-it instruction + the kept known-note sentence).

## Review-focus answers

1. No rule lost: byte proof above.
2. Every moved paragraph has a failing-on-change test: mutation proof above. Paragraph 1 is pinned by 5 tests (known note, finding/source, the three shape lines), paragraph 2 by 1, paragraph 3 by 5, paragraph 4 by 2.
3. Pointer line: names `references/findings.md` and what it holds (layout notes, `bug-file` folder row, `archive` precedence, `Grown from` line); pinned by `has '`references/findings.md`'` and a `hasline` of the four topic words. Three more tests pin "moved, not copied" (the SKILL.md must not hold `make ONE plan row`, `Precedence:`, `**Grown from:**`, `repeats its box name`) so the diet cannot silently regrow.
4. Choice: the sentence "A known note makes no plan row (`references/execute.md`, "Known rejections")" is KEPT in SKILL.md (end of the pointer line, about 85 bytes). Reason: it is a gate rule an agent must know without opening findings.md, and it keeps the existing test at the old line 294 on SKILL.md unchanged. The sentence also stays in findings.md as the first words of paragraph 1 (word for word move), so it is duplicated on purpose; findings.md has its own pin.
5. Size: 11143.

## Files changed

- `codescout-companion/skills/box-layout/SKILL.md`
- `codescout-companion/skills/box-layout/references/findings.md` (new)
- `codescout-companion/skills/box-layout/box-layout.test.sh`
Nothing else; the main checkout and the peer's `buddy/tests/test_migrate_global.py` were not touched. All codescout calls and shell commands were pinned to the worktree. No push, no subagent, no release.sh, no run-all.sh.

## Self-review

- Style of the new text: English, present tense, current situation only.
- The "moved, not copied" tests use `repeats its box name`: a future edit that legitimately names that phrase in SKILL.md would trip it; that is the intent (the detail lives in findings.md).
- The new file has no code block and no `codescout box new` word, so the template-name check and the call-legality test do not scan anything new (legality: 72 passed).

## Concerns

- None blocking. Task 2 starts with 1145 free bytes in SKILL.md. The pointer line is the only deviation from the brief's size estimate.
- A scratch file `moved-paragraphs.base.txt` was written into the SDD directory for the proof and deleted again; `.superpowers/` shows nothing in `git status`.

## Fix round 1 (review: the pointer's trigger could not fire)

Commit: see `git log` (subject `fix(box-layout): the findings pointer names its triggers`), new commit on top of f0698f73.

Change: the pointer line of SKILL.md section 2 now reads: "Detail for some findings is in `references/findings.md`: read it when a script row has `archive` set, when the `bug-file` rows of one folder fire, when `layout_notes` has a line, or before a `new:` row for a box candidate. A known note makes no plan row (`references/execute.md`, "Known rejections")." The triggers are what the survey prints, not "such a row". The test "findings: the pointer line names what the file holds" became "findings: the pointer line names its four triggers": one `hasline` with the needles `references/findings.md`, `when a script row has `archive` set`, `when the `bug-file` rows of one folder fire`, `when `layout_notes` has a line`, `before a `new:` row for a box candidate`. No other test touched.

RED (test edited, SKILL.md not yet): `bash codescout-companion/skills/box-layout/box-layout.test.sh` -> `FAIL: findings: the pointer line names its four triggers -- no single line holds all needles` / `172 passed, 1 failed`.

GREEN (after the SKILL.md edit): same command -> `173 passed, 0 failed`.

Other suites, once: `layout-fixture.test.sh` 27 passed, 0 failed; `layout-inventory.test.sh` 77 passed, 0 failed; `tests/test-skill-call-legality.sh` Results: 72 passed, 0 failed, 0 skipped.

Size: `wc -c SKILL.md` = 11185 (was 11143; cap 12288; 1103 bytes free).

Files changed: `codescout-companion/skills/box-layout/SKILL.md`, `codescout-companion/skills/box-layout/box-layout.test.sh`.
