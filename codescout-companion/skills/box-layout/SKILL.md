---
name: box-layout
description: "Use when deciding which boxes a project should have: a new flat tracker or bug folder appears, `codescout box check` reports box candidates, a box looks unused, misused or redundant, or before moving flat trackers into boxes."
---

# box-layout

Decide which boxes a project keeps and where each body of records belongs. The result is one plan the operator approves row by row.

Nothing is made, moved or filed before approval. Specs, plans, ADRs and memories are never moved by this skill, and `docs/superpowers/` and `docs/plans/` are never surveyed.

## Inputs

- Flat sources: the `*.md` files directly in `docs/trackers/` and `docs/issues/` (not `archive/`).
- Boxes: `codescout box --json` (`boxes[]` with `key`, `title`, `summary` (its one-line rule); each collection with `address`, `dir`, `hot`, `lifecycle`, `summary`; `candidates`; `memory_topics`) and `codescout box check --json` (`candidates`, `layout_notes`: text lines).
- Templates: `codescout box new` lists the binary's. The skills ship more as folders: the `recon-box` folder of skill `codescout-companion:reconnaissance`, the `hygiene-box` folder of `codescout-companion:tracker-hygiene`, the `pika-box` folder of the `buddy` skill `codescout-pika`, the `layout-box` folder of this skill.
- Memory topic names, only to spot a topic that behaves like a ledger.

## 1. Survey

The survey writes nothing to the project tree. The binary may create its own `.codescout/` skeleton. Run these, read the output, and ask the operator nothing yet.

```bash
python3 <skill dir>/layout_inventory.py <repo> --json
codescout box --json
codescout box check --json
codescout box new
```

`layout_inventory.py` prints one row per source: `path`, `shape` (`ledger`, `session-log`, `bug-file`, `document`), `records`, `statuses`, `status`, `last_touch`, `days_idle`, `readers`, `archive`. It also counts the installed skills of the profile as readers.

A row with status `template` is never a plan row. A row with `last_touch` `untracked` is not a plan row: commit it first, or leave it out of the plan (`codescout trackers apply` reads sources at HEAD).

Then `memory(action="list")` for the topic names, and for each collection `codescout box <address> list` and its readme.

## 2. Findings

Each finding becomes at most one plan row (a same-summary note: one per collection). Report only the findings that fire.

| Finding | Detect | Proposed row |
|---|---|---|
| homeless records | a script row with shape `ledger`, `session-log` or `bug-file`, `archive` null, and no box that takes its records | `target`: an existing `<box>/<collection>`, or `new:<template> <box>/<collection>` with a named template |
| unused box | a collection whose `lifecycle` is not `ledger` (a ledger never ends), whose `codescout box <address> list` shows no live entry and whose newest commit (`git log -1 --format=%cs -- <dir>`) is older than 60 days | `target` `archive`: retire it (the `exit_when` of its readme), or keep it and say why |
| misused box | a collection whose live entries fit another collection's `summary` better than their own | refile into the better box, or widen the `summary` in the readme |
| redundant boxes | two collections with overlapping `summary` and `entry_kinds` | merge into one collection |
| box candidate | `codescout box check --json` lists `candidates` | `new:<template> <box>/<collection>`, or reject it (section 4) |
| layout note | a line of `layout_notes` | `mv:<box>/<collection>` for a move note, `summary:<new first sentence>` for the same-summary note |
| no-box source | a script row with shape `document` (a snapshot or a policy) and `archive` null | `no-box`: move it out as a report or a convention with the `doc` tool's `move` action (arguments `id` and `new_rel_path`, a path relative to the repo root) into the folder the operator names at the gate (a conventions or reports folder of the project); never make a box of it |
| ledger in memory | a memory topic that holds dated, status-bearing items | tell the operator; no row, no move |

A layout note's finding is `layout-note`, its `source` the collection address. `<a> repeats its box name; move it: codescout box mv <from> <box>/<name>`: pick the box from `codescout`, `quality`, `knowledge`, `runtime`, `knowledge-log`. `<a> is a skill's collection; move it: codescout box mv <from> <to>`: the target `mv:<to>` is given. `<list> carry the same summary; edit the readme of each`: no target, one `summary:<new first sentence>` row per collection of the list, the operator writes the sentence at the gate.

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
  - `no-box` (not a record ledger),
  - `mv:<box>/<collection>` (move the collection to that address),
  - `summary:<new first sentence>` (replace the first sentence of its readme body).
- `reason`: one line, with the finding name and the evidence (`days_idle`, record count, the candidate count).

A `mv:` or `new:` row names one of the five boxes. Show its rule (`boxes[].summary` of `codescout box --json`) beside the row.

The plan lists only approved rows. A rejected or deferred row is not filed in the plan.

## 4. Gate

Show the whole plan on one screen. The operator answers per row: approve, approve with another target, reject or defer.

- Another target replaces the proposed one in the filed row: a row the script marks `archive` that the operator keeps gets `no-box` or a box target.
- A deferred row stays out; the next run proposes it again.
- A rejected box candidate is filed as a decision with the field `not_a_box` (section 5), so that `codescout box check` stops listing it.

When the repository has no `runtime` collection, say so on the first line of the screen and ask for the bootstrap (read `references/execute.md` before the first step). Each of its three steps is its own approval. When the operator declines, nothing is filed and the run stops.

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

- A plan titled with today's date exists: `add` refuses; see "A plan of today" in `references/execute.md`.

A rejected box candidate is a separate `decision`. `not_a_box` and `topics` go under `fields`, and the topics value is the candidate's own topic, so that the entry never makes another topic a candidate:

```bash
codescout box runtime/runtime add --kind decision --title "Not a box: <topic>" \
  --text body - '{"fields":{"not_a_box":"<topic>","topics":["<topic>"]}}' <<< "Rejected YYYY-MM-DD: <reason>"
```

## 6. Execute the approved rows

Execute the rows of the filed plan, row by row. Show each result and stop at a refusal. A rejected or deferred row is not executed. A command that prints a git line commits nothing: run that line, by exact name.

The rules of the targets `new:`, `no-box`, `archive` and of a merge or refile: `references/execute.md`.

- `mv:<box>/<collection>`: run `codescout box mv <from> <to>` as a dry run, show the places it lists "by hand", then run it with `--apply` (the row is approved). Fix the "by hand" places that cite this repository's own collection (a script, a CI file); leave a place that models another project (a fixture), and say which. Commit the files you fixed, by exact name, with the paths of the printed commit line, plus the project's trailer; then run `codescout box check`.
- `summary:<new first sentence>`: replace the first sentence of the readme body of the collection, and commit the readme by name.

A row that no run can finish (a flat file whose target is an existing collection, or a retire that was refused) stays in the open plan until it is done.

## 7. Record the decisions

After Execute, run `record` once with the whole decided table, rejected and deferred rows too (a run that stops early records its rows). An empty table skips `record`: an empty stdin is refused.

When `codescout box --json` lists no `codescout/layout` collection, make it first: `codescout box new <skill dir>/layout-box --title "Layout proposals"`, then commit the paths it prints, by exact name.

```bash
codescout box codescout/layout record <<'EOF'
{"finding":"layout-note","source":"bugs/bugs","target":"mv:quality/bugs","decision":"approved","outcome":"done"}
EOF
```

JSON lines on stdin, one object per row: `finding` (`layout-note`, `homeless`, `unused`, `misused`, `redundant`, `candidate`, `no-box`, `other`), `source`, `target` (`<box>/<collection>`, `mv:…`, `new:…`, `summary:…`, `archive` or `no-box`), `decision` (`approved`, `changed`, `rejected`, `deferred`; `changed` needs `proposed_target`, the skill's own target), `outcome` (`done`, `refused` when a command refused, `none` for a row not executed: rejected, deferred, cut off, or an approved flat-file `archive`), optional `reason` (`null` means absent).

A bad row prints `NOT DONE — ` with the fix, exits 2 and files nothing: correct it, run again. A row whose title (`<project>: <finding> <source>`) has a live entry filed today is skipped and named. `record` commits what it files.

## 8. Close the plan

A row counts as executed when its source is done: a flat file is gone from its folder (moved or archived), a bug folder holds no bug file, and, for a box target, the target collection holds its entries; a collection address is retired or merged; a `topic <name>` row has its open entries promoted into the new box; an `mv:` row, when its target collection exists and its source is gone; a `summary:` row, when the first sentence of the readme body is the new one. When every row of the plan entry is executed, close it, then run the git line that `close` prints:

```bash
codescout box runtime/runtime close <entry key> done --text reason - <<< "all rows executed"
```

Then run `codescout box check`; it must print no findings for the plan entry. Then, if it exists, `codescout box codescout/layout check`.

## Rules

- Read the output of every call before the next one. A claim about a box needs the line you read.
- The plan names a template only if `codescout box new` or a skill folder lists it.
- A source that the plan marks `archive` or `no-box` is never migrated into a box.
- Commit only the paths a command prints and the by-hand files you fixed, by exact name.
