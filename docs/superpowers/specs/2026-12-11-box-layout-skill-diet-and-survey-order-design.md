# box-layout `SKILL.md` diet and survey order — Design

Date: 2026-12-11. Status: approved by the operator in conversation ("da", 2026-12-11).
Closes: bug `2026-12-10-box-layout-skill-md-has-96-bytes-left-under-its-12288-cap` (by refactor, the cap stays 12288) and bug `2026-12-10-box-layout-survey-codescout-box-json-makes-an-uncommitted`.

## Intent

`codescout-companion/skills/box-layout/SKILL.md` is 12267 bytes against a cap of 12288, so the next change must move text before it adds a rule. The survey fix of the second bug needs about 150 bytes it does not have. Moving per-finding detail to `references/` frees room for both and for later changes, without raising the cap (a larger `SKILL.md` costs tokens in every session that loads it).

## Measurement (bytes per section, 2026-12-11)

§ 2 Findings 3182; § 1 Survey 1147; § 3 1119; § 5 1120; § 6 1105; § 4 Gate 1009; § 7 988; § 8 864; Inputs 778; Rules 364; preamble 589. § 2 is a quarter of the file: the detector table, then four paragraphs of per-finding detail (layout notes, the `bug-file` folder row, `archive` precedence, the `Grown from` line).

## Goals

- `SKILL.md` keeps the steps and the detector table; the four per-finding paragraphs of § 2 move to a new `references/findings.md`, word for word. Expected: about 1500 bytes freed.
- The survey does not write into the project tree before the operator agrees: it runs `codescout box check --json` first, and when that answers `not_done` (no root ledger) it stops and goes to the bootstrap at the Gate, then starts the survey again.
- Line 21 ("The survey writes nothing to the project tree. The binary may create its own `.codescout/` skeleton.") states what the real binary does, as measured.

## Non-goals

- No change to the binary, to `record.py`, to the row format or to any rule's meaning. No version bump. `tracker-hygiene` is not touched.
- No change of the cap: it stays 12288 and is checked by `box-layout.test.sh:56`.

## Anti-goals

- A rule that exists only in `references/findings.md` with no test pinning its words (every moved paragraph keeps a `hasref`/`hasrefline` test).
- A survey fix proven only by phrase tests: a real-binary stanza must show which survey calls write into a repository with no root ledger.

## Approaches

1. **Move the four § 2 paragraphs to `references/findings.md` and reorder the survey (chosen).** Same shape as the earlier move of the § 7 field list to `execute.md`.
2. Raise the cap. Rejected: costs tokens in every session, and the next feature meets the new cap.
3. Keep the survey order and make the Gate test for the uncommitted skeleton (`git status`). Rejected: more text, and the test can give a false positive on a repository whose skeleton the operator made on purpose.
4. Move one paragraph only. Rejected: the same problem returns with the next feature.

## Design

- New `codescout-companion/skills/box-layout/references/findings.md`: the four paragraphs as they are in § 2 now (the one that starts "A known note makes no plan row" keeps its pointer to `references/execute.md`), under one heading. § 2 ends with one pointer line that names the file and says what it holds.
- Tests that pin the moved text (lines 65, 80, 96, 178 and 317 of `box-layout.test.sh`; the implementer greps for others) move from `has`/`hasline` to `hasref`/`hasrefline` with a `REF`-style variable for `findings.md`, same words.
- § 1: `codescout box check --json` is the first call. Text: when it answers `done:false` with `not_done`, the repository has no root ledger: stop the survey and go to the bootstrap of section 4; after the operator approves, start the survey again. The Gate's condition "no `runtime` collection" is replaced by the same `not_done` test. Line 21 says which calls write, from the stanza.
- Real-binary stanza (repo F of `layout-fixture.test.sh`): a git repository with one commit and no root ledger; each of the four survey calls runs alone, and `git status --short` is read after each. It asserts that `codescout box check --json` answers `not_done` and leaves the status empty, and records which other call writes. If `codescout box check --json` writes, the implementer stops (the design fails).

## Left to the builder

The exact wording of the pointer line and of the § 1 sentence, within the caps. The release is the operator's call (`release.sh`, `NO_PUSH=1`).
