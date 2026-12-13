---
name: box-layout
description: "Use when deciding which boxes a project should have: a new flat tracker or bug folder appears, `codescout box check` reports box candidates, a box looks unused, misused or redundant, or before moving flat trackers into boxes."
---

# box-layout

The layout is what `codescout box --json` lists: each key of `boxes[]` is a box, one of the five default boxes or not. The skill reconciles three sources against it, turns each disagreement into one plan row, has the operator gate every row, executes the approved rows and records every row in `codescout/layout`.

Nothing is made, moved or filed before approval. Specs, plans, ADRs and memories are never moved by this skill, and `docs/superpowers/` and `docs/plans/` are never surveyed.

## Inputs

- The layout: `codescout box --json`. `boxes[].summary` is the one-line rule of a box, often null.
- Source 1, what the binary reports: `codescout box check --json`, with `candidates`, `layout_notes` and `root_problems`, and the `not_done` of a missing root ledger.
- Source 2, records with no box: the `*.md` files directly in `docs/trackers/` and `docs/issues/` (not `archive/`), one row each from `layout_inventory.py`.
- Source 3, layout changes since the last record: collections made, moved or removed under `docs/boxes/`, from `layout_changes.py`.
- Templates: `codescout box new` lists the binary's and the repository's. The skills ship more as folders: the `recon-box` folder of skill `codescout-companion:reconnaissance`, the `hygiene-box` folder of `codescout-companion:tracker-hygiene`, the `pika-box` folder of the `buddy` skill `codescout-pika`.

Read `references/boxes.md` when a box has no `summary`, a row names a box that `boxes[]` does not list, a typed collection or a template folder, a collection has a `scripts/` folder, or `layout_changes.py` lists a change.

## 1. Survey

Run `codescout box check --json` first, alone, in its own call.

```bash
codescout box check --json
```

When `codescout box check --json` answers `done:false` with a `not_done` that names the root ledger, the repository has no root ledger. Stop the survey and go to the bootstrap of section 4. After it, start the survey again. Until then `codescout box --json` writes into the tree (`references/execute.md`).

When it answers no such `not_done`, run these, read the output, and ask the operator nothing yet. `<repo>` is the top level of the checkout.

```bash
python3 <skill dir>/layout_inventory.py <repo> --json
python3 <skill dir>/layout_changes.py <repo> --json
codescout box --json
codescout box new
```

A row with status `template` is never a plan row. A row with `last_touch` `untracked` is not a plan row: commit it first, or leave it out of the plan.

Then `memory(action="list")` for the topic names; for each collection, `codescout box <address> list` and its readme; for each box with no `summary`, its readme; for each collection with a `scripts/` folder, `codescout box <address> check --json`, the only call that reports its `scripts_index`.

When `codescout box --json` lists the `codescout/layout` collection, read the rejected notes: `codescout box codescout/layout list --all --decision rejected --finding layout-note`. Without that collection no note is known, and the call is skipped.

## 2. Findings

Each finding becomes at most one plan row (a same-summary note: one per collection). Report only the findings that fire.

| Finding | Detect | Proposed row |
|---|---|---|
| homeless records | a script row with shape `ledger`, `session-log` or `bug-file`, `archive` null, and no box that takes its records | `target`: an existing `<box>/<collection>`, or `new:<template> <box>/<collection>` with a named template |
| unused box | a collection whose `lifecycle` is not `ledger`, whose `codescout box <address> list` shows no live entry and whose newest commit under `dir` is older than 60 days | `target` `archive`: retire it (the `exit_when` of its readme), or keep it and say why |
| misused box | a collection whose live entries fit another collection's `summary` better than their own | refile into the better box, or widen the `summary` in the readme |
| redundant boxes | two collections with overlapping `summary` and `entry_kinds` | merge into one collection |
| box candidate | `codescout box check --json` lists `candidates` | `new:<template> <box>/<collection>`, or reject it (section 4) |
| layout note | a line of `layout_notes` | `mv:<box>/<collection>` for a move note, `summary:<new first sentence>` for the same-summary note |
| no-box source | a script row with shape `document` and `archive` null | `no-box`: move it out with the `doc` tool's `move` action (arguments `id` and `new_rel_path`) into the folder the operator names at the gate; never make a box of it |
| ledger in memory | a memory topic that holds dated, status-bearing items | tell the operator; no row, no move |

`references/findings.md` holds the detail of these findings and three more: `box without a rule`, `empty box` and `unplanned change`. Read it when a script row has `archive` set, when the `bug-file` rows of one folder fire, when `layout_notes` has a line, before a `new:` row for a box candidate or an `unused box` row, and when a box has no `summary` or no collection or `layout_changes.py` lists a change. A known note makes no plan row (`references/execute.md`, "Known rejections").

## 3. The plan

One table, one row per source or box. Columns, exactly:

```
| source | shape | target | reason |
|---|---|---|---|
```

- `source`: the repo path of a flat file or of a bug folder, a collection address, a box key, or `topic <name>` for a box candidate.
- `shape`: the script's shape, or `collection`, `box` or `topic`.
- `target`: one of
  - `<box>/<collection>` (an existing collection takes the records),
  - `new:<template> <box>/<collection>` (make it from that template),
  - `archive` (retire or archive whole),
  - `no-box` (not a record ledger),
  - `mv:<box>/<collection>` (move the collection to that address),
  - `summary:<new first sentence>` (the new rule of the collection or box).
- `reason`: one line, with the finding name and the evidence (`days_idle`, record count, the candidate count).

A row may name any box. Show the rule of its box beside the row (`references/boxes.md`, "The rule of a box"). A box not made yet has no rule: a default box shows its row of the table in `references/execute.md`; for another box the `reason` cell carries its rule in one sentence.

The plan lists only approved rows. A rejected or deferred row is not filed in the plan.

## 4. Gate

Show the whole plan on one screen. Below it, show the `made without a plan` block (`references/boxes.md`, "Unplanned changes") and the lines of `root_problems` and `scripts_index`: the skill fixes neither. The operator answers per row: approve, approve with another target, reject or defer. An unplanned change is kept or marked a mistake.

- Another target replaces the proposed one in the filed row: a row the script marks `archive` that the operator keeps gets `no-box` or a box target.
- A rejected or deferred row is filed by `record` (section 7) before the plan is filed. The next run proposes a deferred row again.
- A known layout note is one line: `known: <note> rejected <date> [[key]]`. On `reopen` the note is a normal row; its rejected row is closed `dropped`.
- A rejected box candidate is a `decision` with the field `not_a_box`, so that `codescout box check` stops listing it (`references/execute.md`, "A rejected box candidate").

When `codescout box check --json` answers `done:false` with a `not_done` that names the root ledger, show only that line and ask for the bootstrap. Read `references/execute.md` before the first step of the bootstrap. Each of its three steps is its own approval. When the operator declines, nothing is filed and the run stops. After the bootstrap, start the survey again.

## 5. File the plan

One entry in `runtime/runtime`, kind `decision`, status `open`, title `Box layout YYYY-MM-DD` (today), body the approved table. Consumers read the newest open `Box layout` entry. A run with no plan row files no plan.

First list the open plans: `codescout box runtime/runtime list`, lines titled `Box layout`.

- No open plan: add.

```bash
codescout box runtime/runtime add --kind decision --title "Box layout YYYY-MM-DD" \
  --text body - '{"fields":{"topics":["box-layout"]}}' < plan.md
```

- An older open plan: file the new plan and close the old one in one call; the old entry ends `superseded`. Run the git line it prints.

```bash
codescout box runtime/runtime supersede <old key>... --title "Box layout YYYY-MM-DD" \
  --text body - '{"fields":{"topics":["box-layout"]}}' < plan.md
```

- A plan titled with today's date exists: `add` refuses; see "A plan of today" in `references/execute.md`.

## 6. Execute the approved rows

Execute the rows of the filed plan, row by row. Show each result and stop at a refusal. A rejected or deferred row is not executed. A command that prints a git line commits nothing: run that line, by exact name.

The rules of each target (`mv:`, `summary:`, `new:`, `no-box`, `archive`, a merge or refile): `references/execute.md`. A row into a box not in `boxes[]` also writes its rule (`references/boxes.md`, "A row to a new box").

A row that no run can finish (a flat file whose target is an existing collection, or a retire that was refused) stays in the open plan until it is done.

## 7. Record the decisions

When `codescout box --json` lists no `codescout/layout` collection, make it first: `codescout box new <skill dir>/layout-box --title "Layout proposals"`, then commit the paths it prints, by exact name.

Each row is filed by one `record` call only, so run `record` twice: after the Gate answers, the rejected and deferred rows; after Execute, every other row. An empty table skips its call. Take each row's `source` from the table decided at the gate, never from the filed plan.

```bash
codescout box codescout/layout record <<'EOF'
{"finding":"layout-note","source":"bugs/bugs","target":"mv:quality/bugs","decision":"approved","outcome":"done"}
EOF
```

The fields of a row: `references/execute.md`.

A bad row prints `NOT DONE` with the fix and files nothing: correct it, run again. A row whose title (`<project>: <finding> <source>`) has a live entry filed today is skipped and named. `record` commits what it files.

## 8. Close the plan

A row counts as executed when its source is done: a flat file is gone from its folder, a bug folder holds no bug file, and, for a box target, the target collection holds its entries; a collection address is retired or merged; a `topic <name>` row has its open entries promoted; an `mv:` row, when its target collection exists (`box mv` rewrites the row's source cell to the target); a `summary:` row, when the first sentence of the readme body is the new one, or for a box key its `summary:` line; a box key's `archive` row, when its readme is gone. When every row of the plan entry is executed, close it, then run the git line that `close` prints:

```bash
codescout box runtime/runtime close <entry key> done --text reason - <<< "all rows executed"
```

Then run `codescout box check`; it must print no findings for the plan entry. Then, if it exists, `codescout box codescout/layout check`.

The run is done when every row is recorded and the plan entry is closed or holds only rows no run can finish.

## Rules

- Read the output of every call before the next one. A claim about a box needs the line you read.
- The plan names a template only if `codescout box new` lists it or it is a template folder.
- A source that the plan marks `archive` or `no-box` is never migrated into a box.
- Commit only the paths a command prints and the by-hand files you fixed, by exact name.
