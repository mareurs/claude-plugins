# Gate, filing and execute: details

Details of `SKILL.md`: the rules of each target for section 6 (the targets `mv:`, `summary:`, `new:`, `no-box`, `archive` and the merge or refile of a collection) with the test that makes a row executed for section 8, the bootstrap of the root ledger for section 4, for section 5 a plan of today and a rejected box candidate, the rule of each box for section 3, the known rejections for sections 2 and 4, and the fields of a `record` row for section 7. A command that prints a git line commits nothing: run that line, by exact name.

## Targets of section 6

- `mv:<box>/<collection>`: run `codescout box mv <from> <to>` as a dry run, show the places it lists "by hand", then run it with `--apply`. Fix the "by hand" places that cite this repository's own collection (a script, a CI file); leave a place that models another project (a fixture), and say which. Commit the files you fixed, by exact name, with the paths of the printed commit line, plus the project's trailer; then run `codescout box check`. Executed when its target collection exists: `box mv` rewrites the row's source cell to the target.
- `summary:<new first sentence>` of a collection: replace the first sentence of the readme body, and commit the readme by name. Executed when the first sentence of the readme body is the new one.
- `new:<template> <box>/<collection>`: `codescout box new <template> <box>/<collection> --title "<title>"`. For a skill-folder template, `<template>` is its folder path. When it prints `warning: .gitignore also holds changes no commit has`, stop and tell the operator: the printed commit takes the whole file. For a box candidate, add the `**Grown from:**` line to the new readme before the commit. Then commit the paths `box new` printed, the readme among them. Then move each open entry of the topic: `codescout box <from> promote <entry> --to <box>/<collection>`, and add `--kind <kind>` when the target lists several kinds (`kinds:` of `codescout box <address>`); a typed target also needs the fields of its type (`references/boxes.md`, "Typed collections"). A `topic <name>` row is executed when its open entries are promoted.
- `no-box`: move it out with the `doc` tool's `move` action (arguments `id` and `new_rel_path`, a path relative to the repo root) into the folder the operator names at the gate (reports or conventions). Its `id` is the document key (the `find` action on the path returns it), never a path. It prints no git line: commit the paths of `stage_together`. Executed when the file is gone from its folder.
- `archive` row whose source is a flat file: not executed here; the tracker hygiene sweep archives it. Executed when the file is gone from its folder.
- `archive` row whose source is a collection address: `codescout box <box>/<collection> end`. It refuses a ledger and a collection with an open entry; then tell the operator, no move. Executed when the collection is retired.
- `archive` row whose source is a box key (an empty box): no verb removes a box; `end` refuses it with ``NOT DONE — box `<box>` holds no collection``. Run `git rm -- docs/boxes/<box>/readme.md` and commit that path. Executed when its readme is gone.
- `summary:` row whose source is a box key: write the sentence as the `summary:` line in the frontmatter of `docs/boxes/<box>/readme.md`, then commit that path. Executed when the readme has the new `summary:` line.
- Merge or refile: `codescout box <from> promote <entry> --to <box>/<collection>` for each open entry (`--kind <kind>` as above). It refuses a closed entry, the same collection as target, and a source whose readme lacks the line `promoted: terminal`; then tell the operator, no move. A typed collection cannot declare that line (`references/boxes.md`, "Typed collections"). After a merge, `end` the source when it is a stream with no open entry left. A `summary` widened in a readme is the operator's edit. Executed when the source collection is retired or merged.
- The move of a flat file's or a bug folder's records into an existing collection is not done by this skill. It makes sure the target collection exists. Such a row is executed when the flat file is gone from its folder, or the bug folder holds no bug file, and the target collection holds its entries.

## Bootstrap of the root ledger

With no root ledger, `codescout box`, `codescout box --json`, `codescout box check --json` and `codescout box new` with no argument make no skeleton. `codescout box check --json` exits 2: with `not_shown` "no boxes in this repository; …", or with `not_done` "this repository has no root ledger; …" where `.codescout/` or another collection exists. In that second case `codescout box --json` answers `shown:true`, so it does not tell you that the ledger is missing.

The first `codescout box new <template>` or `codescout box add` makes the skeleton in the same call: `.codescout/harness.md`, the root ledger `docs/boxes/runtime/runtime/`, and the lines `/.codescout/derived.db*` and `.hidden/` in `.gitignore` when it lacks them. It commits nothing. In a linked worktree, `box new` makes no `.codescout/harness.md`, only `codescout box new runtime` makes the root ledger, and a key-less `codescout box add` is refused.

In a linked worktree, run `codescout box check --json` in the main checkout before step 1. When the main checkout has the root ledger, do not make a second one: bring the commit that holds it into the branch, and skip the three steps.

The three steps of the gate, each its own approval:

1. Run `git diff HEAD -- .gitignore`. When it holds changes other than the line `/.codescout/derived.db*`, stop and tell the operator; never commit them: step 3 commits the whole file. Otherwise go on: step 2 adds the line `/.codescout/derived.db*` when the file lacks it.
2. `codescout box new runtime --title Runtime`
3. Commit the paths of the `commit it:` line and of the `skeleton:` lines that step 2 prints, by exact name. When step 2 printed `warning: .gitignore also holds changes no commit has`, stop and tell the operator instead.

When the operator approves step 2 and declines step 3, name the paths of the `commit it:` line and of the `skeleton:` lines that step 2 printed, which it left uncommitted, and say that the next `codescout box check --json` will not report them: it answers with its findings once the skeleton exists, and an `add` then leaves its entry uncommitted.

## A plan of today

- A plan titled with today's date is open: `add` refuses a second one. Change its rows with `codescout box runtime/runtime edit <key> --old '<old row>' --new '<new row>'` (one occurrence per call), then run the git line it prints. If today's plan is closed, `add` refuses and prints a reopen call (`codescout call doc '{"action":"update","id":"<id>","patch":{"status":"open"}}'`); run it as printed, then edit.

## A rejected box candidate

A rejected box candidate is a separate `decision`. `not_a_box` and `topics` go under `fields`, and the topics value is the candidate's own topic, so that the entry never makes another topic a candidate:

```bash
codescout box runtime/runtime add --kind decision --title "Not a box: <topic>" \
  --text body - '{"fields":{"not_a_box":"<topic>","topics":["<topic>"]}}' <<< "Rejected YYYY-MM-DD: <reason>"
```

## The five box rules

This table supplies the rule for a default box under [The rule of a box](../SKILL.md#the-rule-of-a-box). The values come from Codescout 0.15.0 (`DEFAULT_BOXES`). `layout-fixture.test.sh` checks them against the binary.

| box | rule |
|---|---|
| `codescout` | A codescout skill, hook or tool writes it, or it measures codescout tool use. |
| `quality` | A defect or a gap that someone found: something is wrong or missing. |
| `knowledge` | Read to learn what is true or what was decided. |
| `runtime` | Read to decide what to do next; the root ledger lives here. |
| `knowledge-log` | The log of one work stream, kept as history. |

## Known rejections

A note is known when every collection address it names has a `layout-note` row with `decision` `rejected`. The addresses come from the text of the note: `<a> ...`, or the comma list of a same-summary note. A note that names several collections is known only when every one has a rejected row. A deferred row is never known. A rejection stands until the operator reopens it.

The call of section 1 reads the rejected rows and prints each row's status. `--all` is required: it includes a row closed as `mined`, which `list` without it hides, so the note would return. A row closed `mined` still makes its note known. A row with status `dropped` is not a rejection that stands: skip it. The title of a rejected row ends with its `source`; its key starts with the date of the rejection. Section 4 shows a known note as one line, `known: <note> rejected <date> [[key]]`; on `reopen` it is a normal row.

When the operator says `reopen`, close the rejected row `dropped` and run the git line it prints: `codescout box codescout/layout close <entry> dropped --text reason - <<< "reopened <date>"`. The note is then a normal row of that run, and `record` files that row like any other. A reopen on the UTC day of the rejection works too: a `dropped` row does not block its title, and the new row takes the next free key (`-2`).

## Fields of a `record` row

JSON lines on stdin, one object per row: `finding` (`layout-note`, `homeless`, `unused`, `misused`, `redundant`, `candidate`, `no-box`, `unplanned`, `empty-box`, `no-rule`, `other`), `source`, `target` (`<box>/<collection>`, `mv:…`, `new:…`, `summary:…`, `archive` or `no-box`), `decision` (`approved`, `changed`, `rejected`, `deferred`; `changed` needs `proposed_target`, the skill's own target), `outcome` (`done`, `refused` when a command refused, `none` for a row not executed: rejected, deferred, cut off, or an approved flat-file `archive`), optional `reason` (`null` means absent).

An unplanned row takes `change_sha` from the survey. Record each change separately with its own verdict. Use `other` for a layout issue outside the named finding categories and describe it in `reason`.

A run that stops at a refusal still makes the call after Execute; a row not run gets `none`.
