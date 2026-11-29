---
name: box-layout
description: "Use when deciding which boxes a project should have: a new flat tracker or bug folder appears, `codescout box check` reports box candidates, a box looks unused, misused or redundant, or before moving flat trackers into boxes."
---

# box-layout

Decide which boxes a project keeps and where each body of records belongs. The result is one plan the operator approves row by row.

Nothing is made, moved or filed before approval. Specs, plans, ADRs and memories are never moved by this skill, and `docs/superpowers/` and `docs/plans/` are never surveyed.

## Inputs

- Flat sources: the `*.md` files directly in `docs/trackers/` and `docs/issues/` (not `archive/`).
- Boxes: `codescout box --json` (each collection with `address`, `dir`, `hot`, `lifecycle`, `summary`; `candidates`; `memory_topics`) and `codescout box check`.
- Templates: `codescout box new` lists the binary's (`constitution`, `issues`, `runtime`, `worklog`). The skills ship more as folders: the `recon-box` folder of skill `codescout-companion:reconnaissance`, the `hygiene-box` folder of `codescout-companion:tracker-hygiene`, the `pika-box` folder of the `buddy` skill `codescout-pika`.
- Memory topic names, only to spot a topic that behaves like a ledger.

## 1. Survey

The survey writes nothing to the project tree. The binary may create its own `.codescout/` skeleton. Run these, read the output, and ask the operator nothing yet.

```bash
python3 <skill dir>/layout_inventory.py <repo> --json
codescout box --json
codescout box check
codescout box new
```

`layout_inventory.py` prints one row per source: `path`, `shape` (`ledger`, `session-log`, `bug-file`, `document`), `records`, `statuses`, `status`, `last_touch`, `days_idle`, `readers`, `archive`. It also counts the installed skills of the profile as readers.

A row with status `template` is never a plan row. A row with `last_touch` `untracked` is not a plan row: commit it first, or leave it out of the plan (`codescout trackers apply` reads sources at HEAD).

Then `memory(action="list")` for the topic names, and for each collection `codescout box <address> list` and its readme.

## 2. Findings

Each finding becomes at most one plan row. Report only the findings that fire.

| Finding | Detect | Proposed row |
|---|---|---|
| homeless records | a script row with shape `ledger`, `session-log` or `bug-file`, `archive` null, and no box that takes its records | `target`: an existing `<box>/<collection>`, or `new:<template> <box>/<collection>` with a named template |
| unused box | a collection whose `lifecycle` is not `ledger` (a ledger never ends), whose `codescout box <address> list` shows no live entry and whose newest commit (`git log -1 --format=%cs -- <dir>`) is older than 60 days | `target` `archive`: retire it (the `exit_when` of its readme), or keep it and say why |
| misused box | a collection whose live entries fit another collection's `summary` better than their own | refile into the better box, or widen the `summary` in the readme |
| redundant boxes | two collections with overlapping `summary` and `entry_kinds` | merge into one collection |
| box candidate | `codescout box check` prints `box candidates` | `new:<template> <box>/<collection>`, or reject it (section 4) |
| no-box source | a script row with shape `document` (a snapshot or a policy) and `archive` null | `no-box`: move it out as a report or a convention with the `doc` tool's `move` action (arguments `id` and `new_rel_path`, a path relative to the repo root) into the folder the operator names at the gate (a conventions or reports folder of the project); never make a box of it |
| ledger in memory | a memory topic that holds dated, status-bearing items | tell the operator; no row, no move |

The `bug-file` rows of one folder whose `archive` is null make ONE plan row: `source` the folder (`docs/issues/`), shape `bug-file`, the reason with the count of files.

Precedence: a script row with `archive` set (`idle-no-reader` or `terminal-status`) gets target `archive`, also when its shape is `document`, unless the operator gives it another target at the gate; its reason is the `archive` value. The archive move itself belongs to the tracker hygiene sweep. `no-box` is the plan's own verdict for a source that fits no box; the script never prints it.

A `new:` row for a box candidate adds the line `**Grown from:** [[runtime-runtime]]` to the new readme. The topic's open entries move with `codescout box <from> promote <entry> --to <box>/<collection>`, one call per entry.

## 3. The plan

One table, one row per source or box. Columns, exactly:

```
| source | shape | target | reason |
|---|---|---|---|
```

- `source`: the repo path of a flat file or of a bug folder, a collection address, or `topic <name>` for a box candidate.
- `shape`: the script's shape, or `collection` or `topic`.
- `target`: one of
  - `<box>/<collection>` (an existing collection takes the records),
  - `new:<template> <box>/<collection>` (make it from that template),
  - `archive` (retire or archive whole),
  - `no-box` (not a record ledger).
- `reason`: one line, with the finding name and the evidence (`days_idle`, record count, the candidate count).

The plan lists only approved rows. A rejected or deferred row is not filed.

## 4. Gate

Show the whole plan on one screen. The operator answers per row: approve, approve with another target, reject or defer.

- Another target replaces the proposed one in the filed row: a row the script marks `archive` that the operator keeps gets `no-box` or a box target.
- A deferred row stays out; the next run proposes it again.
- A rejected box candidate is filed as a decision with the field `not_a_box` (section 5), so that `codescout box check` stops listing it.

When the repository has no `runtime` collection, say so on the first line of the screen and ask for the bootstrap. Each of its three steps is its own approval. When the operator declines, nothing is filed and the run stops.

1. Run `git diff -- .gitignore`. When it holds changes other than the line `/.codescout/derived.db*`, stop and tell the operator; never commit them. Otherwise make sure the file holds that line (without it the next call prints `NOT DONE`) and commit it.
2. `codescout box new runtime --title Runtime`
3. Commit the paths it prints, by exact name.

## 5. File the plan

One entry in `runtime/runtime`, kind `decision`, status `open`, title `Box layout YYYY-MM-DD` (today), body the approved table. The JSON gives the entry its topic, which `codescout box check` requires. Consumers read the newest open `Box layout` entry.

First list the open plans: `codescout box runtime/runtime list`, lines titled `Box layout`.

- No open plan: add.

```bash
codescout box runtime/runtime add --kind decision --title "Box layout YYYY-MM-DD" \
  --text body - '{"fields":{"topics":["box-layout"]}}' < plan.md
```

  `add` commits the entry and prints its key.

- An older open plan: file the new plan and close the old one in one call; the old entry ends `superseded`. Run the git line it prints.

```bash
codescout box runtime/runtime supersede <old key>... --title "Box layout YYYY-MM-DD" \
  --text body - '{"fields":{"topics":["box-layout"]}}' < plan.md
```

- A plan titled with today's date is open: `add` refuses a second one. Change its rows with `codescout box runtime/runtime edit <key> --old '<old row>' --new '<new row>'` (one occurrence per call), then run the git line it prints. If today's plan is closed, `add` refuses and prints a reopen call (`codescout call doc '{"action":"update","id":"<id>","patch":{"status":"open"}}'`); run it as printed, then edit.

A rejected box candidate is a separate `decision`. `not_a_box` and `topics` go under `fields`, and the topics value is the candidate's own topic, so that the entry never makes another topic a candidate:

```bash
codescout box runtime/runtime add --kind decision --title "Not a box: <topic>" \
  --text body - '{"fields":{"not_a_box":"<topic>","topics":["<topic>"]}}' <<< "Rejected YYYY-MM-DD: <reason>"
```

## 6. Execute the approved rows

Execute the rows of the filed plan, row by row. Show each result and stop at a refusal. A rejected or deferred row is not executed. A command that prints a git line commits nothing: run that line, by exact name.

- `new:<template> <box>/<collection>`: `codescout box new <template> <box>/<collection> --title "<title>"`. For a skill-folder template, `<template>` is its folder path. When it prints `NOT DONE` about the `.gitignore` line, commit that line first (the bootstrap check) and repeat. For a box candidate, add the `**Grown from:**` line to the new readme before the commit. Then commit the paths `box new` printed, the readme among them. Then move each open entry of the topic: `codescout box <from> promote <entry> --to <box>/<collection>`, and add `--kind <kind>` when the target declares several kinds.
- `no-box`: the `doc` tool's `move` action, as the findings table says. Its `id` is the document key (the `find` action on the path returns it), never a path. It prints no git line: commit the paths of `stage_together`.
- `archive` row whose source is a flat file: not executed here; the tracker hygiene sweep archives it.
- `archive` row whose source is a collection address: `codescout box <box>/<collection> end`. It refuses a ledger and a collection with an open entry; then tell the operator, no move.
- Merge or refile: `codescout box <from> promote <entry> --to <box>/<collection>` for each open entry (`--kind <kind>` as above). It refuses a closed entry, the same collection as target, and a source whose readme lacks the line `promoted: terminal`; then tell the operator, no move. After a merge, `end` the source when it is a stream with no open entry left. A `summary` widened in a readme is the operator's edit.
- The move of a flat file's or a bug folder's records into an existing collection is not done by this skill. It makes sure the target collection exists.

A row that no run can finish (a flat file whose target is an existing collection, or a retire that was refused) stays in the open plan until it is done.

## 7. Close the plan

A row counts as executed when its source is done: a flat file is gone from its folder (moved or archived), a bug folder holds no bug file but its template, and, for a box target, the target collection holds its entries; a collection address is retired or merged; a `topic <name>` row has its open entries promoted into the new box. When every row of the plan entry is executed, close it, then run the git line that `close` prints:

```bash
codescout box runtime/runtime close <entry key> done --text reason - <<< "all rows executed"
```

Then run `codescout box check`; it must print no findings for the plan entry.

## Rules

- Read the output of every call before the next one. A claim about a box needs the line you read.
- The plan names a template only if `codescout box new` or a skill folder lists it.
- A source that the plan marks `archive` or `no-box` is never migrated into a box.
- Commit only the paths a command prints, by exact name.
