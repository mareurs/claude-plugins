# box-layout: record at the gate, rejected layout notes, the five box rules

Follow-up to `2026-12-10-box-layout-skill-default-layout-design.md` (merged, released as codescout-companion 1.26.11). Three gaps that the final review of that work found and left open. Small change: skills, references, tests and this spec only.

## Intent

The operator wants every proposal of `box-layout` and every answer kept, so a later reader can find a common denominator across projects (parent spec, § Intent). Three things still defeat that, or cost the operator calls:

1. **A rejected or deferred row can be lost.** The filed plan holds only approved rows. `record` runs once, after Execute. A session that dies in Execute loses the rejected and deferred rows, which are the rows the parent spec names as its anti-goal.
2. **A rejected layout note comes back.** `layout_notes` of `codescout box check` has no suppression (`layout_notes` in codescout `src/cli/boxes/layout.rs` is pure over the live collections). The note appears in every `box-layout` survey and every sweep. D15 reports it each time, the operator rejects it each time, and a reject resets D15's streak (`tracker-hygiene/SKILL.md` § Graduation).
3. **The five box rules do not exist before the boxes do.** `box new` writes a default box's rule into its readme (`new.rs`), but `box mv` does not, and no command lists the five rules before the boxes exist. A `mv:` or `new:` row names a box, and the operator has no rule to read.

## Goals

- No decided row is lost when a session ends early.
- A layout note that the operator rejected is shown once as known, never proposed again and never reported as a D15 finding.
- A row's box choice shows the box's rule, also when the box is not made.

## Non-goals

- A change to the codescout binary. Two defects stay filed against it: a note cannot be silenced, and `box mv` makes a default box without its rule.
- A new verb, a new collection or a new field. `record` and `check` keep their input and checks.

## Anti-goals

- A suppression that hides a deferred note. A deferred row is proposed again; only a rejected one is known.
- A rule table that drifts from the binary without a failing test.

## Constraints

- Plugin text states the current situation only; it needs codescout 0.15.0 as it is.
- Byte caps: `box-layout/SKILL.md` stays under 12288 (12192 now), `tracker-hygiene/SKILL.md` at most 15360 (15176 now). New rules go to `references/`; `SKILL.md` gets pointers.
- Token economy: the rule table is read only when a row names a box.

## Approaches

| | Skill and spec only | Also change the binary |
|---|---|---|
| 1. Timing | Two `record` calls. | n/a |
| 2. Rejected notes | The skills read `codescout/layout` and treat a rejected note as known. | `layout_notes` honours a decision, as `candidates` honours `not_a_box`. |
| 3. Box rules | A table of the five rules in `references/execute.md`, pinned to the binary by a test. | `box mv` writes the rule; `codescout box --json` lists the five defaults. |

Chosen by the operator: skill and spec only (2026-12-10). Reason: the binary is another repository on another release train, and the skill side works with 0.15.0 and the data `record` already writes. The binary column stays as filed defects; when it lands, the table and the known-rejection read are removed.

## Design

### 1. Two record calls

`record` runs twice, and the two tables do not overlap:

- **After the Gate answers**, before the plan is filed: the rows with `decision` `rejected` or `deferred` (`outcome` `none`; their outcome is final). An empty table skips the call.
- **After Execute:** every other row (`approved`, `changed`, with `done`, `refused` or `none` for a row cut off or an approved flat-file `archive`).

The call after the Gate needs the `codescout/layout` collection, so the first-run line (make the collection from the `layout-box` folder, commit its paths) moves before it. When the operator declines the root-ledger bootstrap, nothing is filed, as today, and no `record` runs.

The partition keeps each row in exactly one call, so a run that crosses midnight UTC files no row twice, though the verb skips a duplicate only on the day it was filed.

### 2. Rejected layout notes are known

A note is **known** when every collection address it names has a `codescout/layout` entry with `finding` `layout-note` and `decision` `rejected`. One call reads them, and it includes terminal entries, so a miner closing a row does not revive the note:

```
codescout box codescout/layout list --all --decision rejected --finding layout-note
```

The title of each row ends with its `source`; the key starts with the date of the rejection.

- **`box-layout` survey:** a known note makes no plan row. The Gate screen lists it in one line (`known: <note> rejected <date> [[key]]`); the operator may say "reopen" to turn it into a normal row. A deferred note is never known.
- **D15:** a known note is not a finding. The sweep prints it as one line of the sweep text and does not count it toward the streak. `layout_notes` that are all known is no finding.
- A rejection stands until the operator reopens it. It does not expire. On "reopen" the skill closes the rejected row `dropped` (reason "reopened <date>"); a `dropped` row does not make a note known, a row closed `mined` still does. `record` skips a row whose title was filed today, so a reopen on the UTC day of the rejection files no new row. The skip is a guard: the key of an entry is the UTC date plus a slug of its title, and the binary refuses a second entry with the same key (`path exists`), also when the first is `dropped` (measured on 0.15.0, 2026-12-11). A reopen on a later day files its row.

When the `codescout/layout` collection does not exist, no note is known.

### 3. The five box rules

`references/execute.md` holds one table: the five default boxes and their rules, copied from `DEFAULT_BOXES` of codescout 0.15.0 and marked as such. `SKILL.md` § 3 says: a box's rule is `boxes[].summary` of `codescout box --json`; a box not made yet has none, so show its row of the table. A test makes each of the five boxes with the real binary in a scratch repository and fails when a readme `summary:` differs from the table.

## Left to the builder

- The exact wording and the byte moves that keep both caps.
- The match of a note to its rejected rows: the collection addresses of a note come from its text (`<a> ...`, or the comma list of the same-summary note).
- Measured on codescout 0.15.0: `list` without `--all` hides a row closed as `mined`, so its note would return; `list --all --decision rejected --finding layout-note` shows it with status `mined`, and shows no deferred row. The real-binary test pins both.

## Tests

- Phrase tests: two `record` calls and their partition, the first-run line before the first call, the `known:` Gate line, "reopen", the D15 known line and its streak rule, the table pointer in § 3.
- Real binary: the rule table equals the five readmes; a rejected `layout-note` row, also closed as `mined`, makes `list --all --decision rejected --finding layout-note` print it; a deferred row does not match.
- Pytest: none; `record` and `check` do not change.
- Each new test must fail against the text before this change.
