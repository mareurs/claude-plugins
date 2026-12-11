# Task 2 report: the survey runs `codescout box check --json` first

Status: DONE_WITH_CONCERNS. Commit `efcae70d` on `refactor/box-layout-diet`.

## What was implemented

- `SKILL.md` § 1: the bash block lists `codescout box check --json` first. A new opening paragraph says: run check first; when it answers `done:false` with `not_done` there is no root ledger; stop the survey, go to the bootstrap of section 4, start the survey again after it. It states what the binary writes (from the stanza, below). The old "The survey writes nothing ... may create" sentences are gone.
- `SKILL.md` § 4 last paragraph: the bootstrap is asked "When `codescout box check --json` answers `done:false` with `not_done`" (the identical test string of § 1) in place of "has no `runtime` collection"; it ends "After the bootstrap, start the survey again."
- `box-layout.test.sh`: the old "survey states what it writes" test is replaced by 9 new tests (order of the block, check-first and stop, start again, what is written, what writes nothing, no blanket claim, no "may create", gate condition and start-again, same test string on exactly 2 lines, old `runtime` collection test absent).
- `layout-fixture.test.sh`: repo F (real binary).

## Stanza (repo F) measured table (codescout 0.15.0, each call in a fresh copy of the repo)

F1 = git repo, one commit, committed `.gitignore` holding `/.codescout/derived.db*`, no root ledger. F2 = one commit holding only a README.

| call | repo | exit | `git status --short` |
|---|---|---|---|
| `codescout box check --json` | F1 | 2 | (empty) |
| `codescout box --json` | F1 | 0 | ` M .gitignore`, `?? .codescout/`, `?? docs/` |
| `codescout box new` | F1 | 0 | (empty) |
| `codescout box` | F1 | 0 | ` M .gitignore`, `?? .codescout/`, `?? docs/` |
| `codescout box --json` | F2 | 0 | `?? .codescout/` |

`check --json` answers `{"done":false,"not_done":"this repository has no root ledger; make it with: codescout box new runtime --title Runtime"}` and writes nothing, so the design holds. After `box --json` made the skeleton in a copy, `check --json` no longer has `not_done` (asserted). The `.gitignore` change in F1 is one added line `.hidden/` (probed by hand). A `.gitignore` without the derived-db line (probed by hand with `target/` only): only `.codescout/` is added. Hence the text's condition "When `.gitignore` holds the derived-db line".

Stanza order followed: the stanza (with only the `check` assertions and printed rows) was run first (29 passed, rows printed), then the text, then the write assertions were added (Step 5), 34 passed.

## RED and GREEN

RED (after the new phrase tests, before the text), `bash codescout-companion/skills/box-layout/box-layout.test.sh`: `172 passed, 10 failed`. Failures: survey order; check-first/stop; start again; box --json/box write; check/new write nothing; no blanket claim; no "may create"; gate not_done + start again; same not_done test (0 lines hold it); old `runtime` collection test still present.

GREEN: `182 passed, 0 failed`; fixture `34 passed, 0 failed`.

Mutation proof (COPY in a temp dir, `sed` on its `SKILL.md`):
- "Stop the survey and go" -> "Halt the survey and go", "ask for the bootstrap" -> "ask for the setup": `FAIL: survey: check --json runs first and stops on not_done, then the bootstrap`, `FAIL: gate: the bootstrap is asked when check answers not_done, ...`, `180 passed, 2 failed`.
- "write nothing." -> "write something.": `FAIL: survey: check --json and box new write nothing (measured)`, `181 passed, 1 failed`.

## Suites (worktree)

- `box-layout.test.sh`: 182 passed, 0 failed
- `layout-fixture.test.sh`: 34 passed, 0 failed
- `layout-inventory.test.sh`: 77 passed, 0 failed
- `tracker-hygiene.test.sh`: Passed 143, Failed 0
- `tests/test-skill-call-legality.sh`: 72 passed, 0 failed, 0 skipped
- `tests/test-skill-frontmatter-yaml.sh`: 40 passed, 0 failed
- `tests/test-skill-positional-tokens.sh`: 9 passed, 0 failed
- `scripts/check-versions.sh`: All versions consistent
- pytest `layout-box/scripts/tests`: 68 passed; pytest `hygiene-box/scripts/tests`: 11 passed
- `wc -c`: box-layout `SKILL.md` 11675 (cap 12288, 613 free; was 11185); tracker-hygiene `SKILL.md` 15194 (unchanged)

## Files changed (3, committed by exact path)

`codescout-companion/skills/box-layout/SKILL.md`, `box-layout.test.sh`, `layout-fixture.test.sh`.

## Self-review

- (1) check runs first, survey stops on `not_done`; stanza proves a clean tree after `check --json` and pins which calls write.
- (2) § 1 and § 4 share the string "When `codescout box check --json` answers `done:false` with `not_done`"; a test requires it on exactly 2 lines; both say the survey starts again.
- (3) Line 21's replacement names only what the stanza asserts. No "may".
- (4) The § 7 first-run ordering test still passes.
- (5) 11675 < 12288. (6) Mutation runs above.
- Sentences are 25 words or fewer.

## Concerns

- Process slip: my first `edit_file` on `layout-fixture.test.sh` left off `workspace` and wrote into the main checkout. I caught it at once, saw its only diff was my 28 inserted lines, and ran `git checkout -- codescout-companion/skills/box-layout/layout-fixture.test.sh` there. The main checkout is clean again (`git status --short` empty). I then redid the edit in the worktree. I never touched `buddy/tests/test_migrate_global.py` (it was not in the main checkout's status).
- The binary's write set depends on `.gitignore`: only `.codescout/` is added when `.gitignore` lacks the derived-db line. The text states that condition. The stanza asserts both F1 and F2.
- `layout_inventory.py` is not measured by the stanza; the text makes no claim about it. The binary's silent write in `box --json` is still worth a report to the codescout repository (bug entry "Open" note); not done here.
- `git commit` used the trailer `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Nothing pushed; no version bump.


# Fix round 1 (commit baad680c)

Two Important findings and three Minors of the Opus review. Both Important findings are right; my measurement agrees with the reviewer.

## Measurement of the sentence (codescout 0.15.0; `codescout box --json` in a fresh copy; each repo: one commit with a README, then the `.gitignore` shown)

| variant of `.gitignore` | `git status --short` | `.gitignore` diff |
|---|---|---|
| `/.codescout/derived.db*` committed | ` M .gitignore`, `?? .codescout/`, `?? docs/` | `+.hidden/` |
| `/.codescout/derived.db*` and `.hidden/` committed | `?? .codescout/`, `?? docs/` | none |
| `.codescout/derived.db*` (no slash) committed | `?? .codescout/` | none |
| `/.codescout/derived.db*` not committed | `?? .codescout/`, `?? .gitignore` (the fixture's own) | none |
| `.hidden/` only, committed | `?? .codescout/` | none |
| `target/` then `/.codescout/derived.db*`, committed | ` M .gitignore`, `?? .codescout/`, `?? docs/` | `+.hidden/` |

The new sentence is true: "When `.gitignore` holds the committed line `/.codescout/derived.db*`, they also add `docs/`, and add `.hidden/` to `.gitignore` when it lacks that line." Repo F now holds F1 (derived), F2 (README), F3 (derived + `.hidden/`), F4 (no leading slash), F5 (line uncommitted), each asserted, plus an assertion that F1's `.gitignore` change is exactly `+.hidden/`.

## Changes

- I1: § 1 now has `codescout box check --json` in its own fenced block right after "Run `codescout box check --json` first, alone, in its own call." The rest of the survey follows "Otherwise run these, read the output, and ask the operator nothing yet." in a second block (`layout_inventory.py`, `box --json`, `box new`). New test: the fenced block holding the check holds no other line.
- I2: the `.gitignore` clause is replaced as above.
- Minor a: § 1 and § 4 share one string, "When `codescout box check --json` answers `done:false` with a `not_done` that names the root ledger"; a test requires it on exactly 2 lines.
- Minor b: § 4 is now "...show only that line and ask for the bootstrap. Read `references/execute.md` before the first step of the bootstrap. Each of its three steps is its own approval. ..." Each sentence is 25 words or fewer. A test rejects "on the first line of the screen".
- Minor c: the write needles now pin "When `.gitignore` holds the committed line `/.codescout/derived.db*`", "they also add `docs/`" and "add `.hidden/` to `.gitignore` when it lacks that line".

## RED (before the text change, tests changed first)

`bash box-layout.test.sh`: `179 passed, 7 failed` (check block alone; stops on not_done; the rest runs otherwise; starts again; docs/ and .hidden/ clause; gate; same not_done test: 0 lines hold it). `layout-fixture.test.sh`: `38 passed, 0 failed` (the new F variants pin the binary, so they pass before the text).

## GREEN

`box-layout.test.sh`: `187 passed, 0 failed`. `layout-fixture.test.sh`: `38 passed, 0 failed`. `layout-inventory.test.sh`: 77 passed, 0 failed. `tests/test-skill-call-legality.sh`: 72 passed, 0 failed, 0 skipped. `tests/test-skill-frontmatter-yaml.sh`: 40 passed, 0 failed. `wc -c SKILL.md`: 11840 (cap 12288, 448 free).

## Mutations (scratch COPY in a temp dir)

- Condition dropped ("They also add `docs/`"): `FAIL: survey: docs/ and the .hidden/ line come only when .gitignore holds the committed line (measured)`, `186 passed, 1 failed`.
- Polarity flipped ("they do not add `docs/`"): the same test fails, `186 passed, 1 failed`.
- `codescout box check --json` put back in the writing block: `FAIL: survey: check block alone -- the fenced block holding the check holds: codescout box check --json||codescout box check --json|python3 ...|codescout box --json|codescout box new`, `186 passed, 1 failed`.

## Concerns

None new. The main checkout is untouched: `git -C /home/marius/work/claude/claude-plugins status --short` printed nothing at the end. Deferred minors not touched, as instructed.


# Fix wave (final review; one commit, message: "fix(box-layout): split the findings pointer; say which survey calls write nothing and when to run the rest")

- Fix 1: the § 2 pointer is now four sentences (7, 18, 17 and 10 words): "`references/findings.md` holds the detail of four findings. Read it when a script row has `archive` set, or when the `bug-file` rows of one folder fire. Read it also when `layout_notes` has a line, and before a `new:` row for a box candidate. A known note makes no plan row (...)". The four needles stay on one line, so the pointer test needed no change and passes.
- Fix 2: "`codescout box check --json` and `codescout box new` with no argument write nothing." The needle in `box-layout.test.sh` changed first.
- Fix 3: "When it answers no such `not_done`, run these, read the output, and ask the operator nothing yet." (17 words). The needle changed first.

RED (needles changed, text not yet): `FAIL: survey: the rest of the survey runs only when check answers no such not_done` and `FAIL: survey: check --json and box new with no argument write nothing (measured)`, `185 passed, 2 failed`.

GREEN: `box-layout.test.sh` 187 passed, 0 failed. `layout-fixture.test.sh` 38/0. `layout-inventory.test.sh` 77/0. `test-skill-call-legality.sh` 72 passed, 0 failed, 0 skipped. `test-skill-frontmatter-yaml.sh` 40/0. `test-skill-positional-tokens.sh` 9/0. `wc -c SKILL.md`: 11903 (cap 12288).

The main checkout `git status --short` is empty. The "not in this round" items were not touched.
