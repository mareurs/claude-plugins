# Task 3 report: the `check` verb of the box

## What I made
`codescout-companion/skills/box-layout/layout-box/scripts/check.py` and `scripts/tests/test_check.py`, in the shape of the hygiene verb (`findings_of`, `main`, `NOT DONE — `, exit 0/1/2, writes nothing).
- Reads `codescout box <box> list --json`, then the file of each `proposal` entry; other kinds are skipped.
- Fields come from the frontmatter by a hand-written regex reader (no PyYAML); `field_of` strips `'...'` (with `''` escape) and `"..."` quotes; an empty value counts as missing.
- Findings: `<key>: missing field <name>` for each of project, finding, source, target, decision, outcome; `<key>: target `<text>` starts with none of mv:, new:, summary:, archive, no-box`. A missing target gives only the missing-field line.
- Tests load the module as `layout_check` by path; the fake goes in through a `load` fixture using `monkeypatch.setitem(sys.modules, "codescout", fake)`.

## TDD Evidence
RED: `python3 -m pytest -q -p no:cacheprovider codescout-companion/skills/box-layout/layout-box/scripts/tests/test_check.py` -> `24 failed` (FileNotFoundError: check.py does not exist).
GREEN: `python3 -m pytest -q -p no:cacheprovider codescout-companion/skills/box-layout/layout-box/scripts/tests` -> `47 passed in 0.14s` (23 of Task 2 + 24 new).
End to end, in a temp repo with the verb copied into the box's `scripts/`: `codescout box codescout/layout check` printed "no findings." for a complete entry; after editing the entry (target `nowhere`, `source` removed) it printed `2026-12-10-t-homeless-a: missing field source` and `...: target `nowhere` starts with none of mv:, new:, summary:, archive, no-box`.

## The real entry's frontmatter (made by `codescout box codescout/layout add`)
```
---
kind: entry
status: open
title: 't: homeless a'
created: 2026-12-10
decision: approved
entry_kind: proposal
finding: homeless
log:
- '2026-12-10 open created codescout:d10869c4-...'
outcome: none
project: t
source: a
status_since: 2026-12-10
target: archive
---

reason
```
Fields are flat, keys sorted, values unquoted unless they need it (`title` is quoted: colon plus space). A second entry with `target: new:hygiene-box x/y z` and `proposed_target: mv:q/r` was written unquoted. `list --json` gives `kind: proposal` per entry (the entry kind), with `path`. Note: `add` printed "not committed: ... readme.md is not committed" but still created the entry. Note: `finding` is typed (one of layout-note, homeless, unused, misused, redundant, candidate, no-box, other); the add refused `finding: "it's: odd"`.

## Files changed
- codescout-companion/skills/box-layout/layout-box/scripts/check.py (new)
- codescout-companion/skills/box-layout/layout-box/scripts/tests/test_check.py (new)
Commit af0c8c62, exact paths staged.

## Self-review
- 14 test functions (24 cases): the five briefed names, plus no-arguments, unreadable list, no `entries`, unreadable file, each target form, quoted values, empty field, missing-target-has-one-line, several findings across entries.
- `test_check_writes_nothing` also asserts the only codescout call is `box ... list --json` and that file bytes are unchanged.
- No version bump, no release.sh, `buddy/tests/test_hook_helpers.py` untouched.

## Concerns
- Multi-line YAML values (block scalars, folded long lines) are not handled; a long `target` that the YAML writer folds onto a continuation line would be read as its first line only. Codescout wrote short values unfolded in every case I saw; I did not test a very long value.
- The scratch repo's `check` reported "template layout-box not found" from the core check; unrelated to this verb.

## Fix round 1

Issue: a `target` with an embedded newline is written by the binary as a block scalar (`target: |-` then indented lines); `field_of` read the header `|-` as the value and gave a false finding.

Changed (`check.py` and `tests/test_check.py` only):
- `field_of` finds the key line, and when the value matches `[|>][0-9+-]*` it reads the following lines (indented, up to the next unindented line or the end of the frontmatter) through the new `block_scalar`, which cuts the common indent, drops trailing blank lines and joins with `\n`. A non-empty block counts as present; an empty block is missing. Quoted and plain values and absent keys are unchanged.
- Real shapes I looked at: `target: |-\n  summary:line one\n  line two`, `source: '#d leading hash'`, `target: '''archive'` (all written by `codescout box codescout/layout add`).

Covering tests (new): test_block_scalar_target_is_read_by_its_text, test_block_scalar_with_bad_prefix_names_the_real_text, test_block_scalar_header_with_indent_indicator, test_block_scalar_with_trailing_newline_header, test_an_empty_block_scalar_is_missing, test_single_quoted_value_with_escaped_quote.

RED (round-0 `check.py` from `git show af0c8c62:...`, copied to the scratchpad under `scripts/` with the new `scripts/tests/test_check.py`; `cd` there, `python3 -m pytest -q -p no:cacheprovider scripts/tests`):
`5 failed, 25 passed`; failing: test_block_scalar_target_is_read_by_its_text, test_block_scalar_with_bad_prefix_names_the_real_text, test_block_scalar_header_with_indent_indicator, test_block_scalar_with_trailing_newline_header, test_an_empty_block_scalar_is_missing. test_single_quoted_value_with_escaped_quote passes on round 0 (it pins behaviour that already worked).

GREEN: `python3 -m pytest -q -p no:cacheprovider codescout-companion/skills/box-layout/layout-box/scripts/tests` -> `53 passed in 0.13s` (Task 2's 23 included).
End to end with the real binary: the entry with `target: |-` / `summary:line one` / `line two` gives no finding; `target: '''archive'` is flagged as `` target `'archive` ``.

Concern: with an indentation indicator (`|2-`) the common indent is cut, not exactly the indicator, as ordered; a real `|2-` value that begins with spaces would lose them (more lenient, never a false finding).
