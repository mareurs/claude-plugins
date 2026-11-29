---
name: box-layout
description: Use when deciding which boxes a project should have: a new flat tracker or bug folder appears, `codescout box check` reports box candidates, a box looks unused, misused or redundant, or before moving flat trackers into boxes.
---

# box-layout

Decide which boxes a project keeps and where each body of records belongs. The result is one plan the operator approves row by row.

Nothing is made, moved or filed before approval. Specs, plans, ADRs and memories are never moved by this skill, and `docs/superpowers/` and `docs/plans/` are never surveyed.

## Inputs (read only)

- Flat sources: the `*.md` files directly in `docs/trackers/` and `docs/issues/` (not `archive/`).
- Boxes: `codescout box --json` (each collection with `address`, `dir`, `hot`, `summary`; `candidates`; `memory_topics`) and `codescout box check`.
- Templates: `codescout box new` lists the binary's (`constitution`, `issues`, `runtime`, `worklog`). The skills ship more as folders: `<skill dir>/recon-box`, `hygiene-box`, `pika-box`.
- Memory topic names, only to spot a topic that behaves like a ledger.

## 1. Survey

Run these, read the output, and ask the operator nothing yet.

```bash
python3 <skill dir>/layout_inventory.py <repo> --json
codescout box --json
codescout box check
codescout box new
```

`layout_inventory.py` prints one row per source: `path`, `shape` (`ledger`, `session-log`, `bug-file`, `document`), `records`, `statuses`, `status`, `last_touch`, `days_idle`, `readers`, `archive`. It also counts the installed skills of the profile as readers.

Then `memory(action="list")` for the topic names, and for each collection `codescout box <address> list` and its readme.

## 2. Findings

Each finding becomes at most one plan row. Report only the findings that fire.

| Finding | Detect | Proposed row |
|---|---|---|
| homeless records | a script row with shape `ledger`, `session-log` or `bug-file`, `archive` null, and no box that takes its records | `target`: an existing `<box>/<collection>`, or `new:<template> <box>/<collection>` with a named template |
| unused box | a collection whose `codescout box <address> list` shows no live entry and whose newest commit (`git log -1 --format=%cs -- <dir>`) is older than 60 days | `target` `archive`: retire it (the `exit_when` of its readme), or keep it and say why |
| misused box | a collection whose live entries fit another collection's `summary` better than their own | refile into the better box, or widen the `summary` in the readme |
| redundant boxes | two collections with overlapping `summary` and `entry_kinds` | merge into one collection |
| box candidate | `codescout box check` prints `box candidates` | `new:<template> <box>/<collection>` (add the line `**Grown from:** [[runtime-runtime]]` to its readme), or reject it (section 4) |
| no-box source | a script row with shape `document` (a snapshot or a policy) | `no-box`: move it out as a report or a convention with `doc(action="move")`; never make a box of it |
| ledger in memory | a memory topic that holds dated, status-bearing items | tell the operator; no row, no move |

A script row with `archive` set (`idle-no-reader` or `terminal-status`) is an `archive` row: its reason is the `archive` value. The archive move itself belongs to the tracker hygiene sweep; the plan only records it.

## 3. The plan

One table, one row per source or box. Columns, exactly:

```
| source | shape | target | reason |
|---|---|---|---|
```

- `source`: the repo path of a flat file, a collection address, or `topic <name>` for a box candidate.
- `shape`: the script's shape, or `collection` or `topic`.
- `target`: one of
  - `<box>/<collection>` (an existing collection takes the records),
  - `new:<template> <box>/<collection>` (make it from that template),
  - `archive` (retire or archive whole),
  - `no-box` (not a record ledger).
- `reason`: one line, with the finding name and the evidence (`days_idle`, record count, the candidate count).

## 4. Gate

Show the whole plan on one screen. The operator answers per row: approve, reject or defer.

- An approved row goes into the plan entry.
- A deferred row stays out and the next run proposes it again.
- A rejected row stays out. A rejected box candidate is filed as a decision with the field `not_a_box` (below), so that `codescout box check` stops listing it.

When the repository has no `runtime` collection, say so on the first line of the screen and ask for the bootstrap. After the answer:

1. Make sure `.gitignore` holds the line `/.codescout/derived.db*`. Without it the next call prints `NOT DONE`. Commit that line first.
2. `codescout box new runtime --title Runtime`
3. Commit the paths it prints, by exact name.

Each of the three is its own step.

## 5. File the plan

One entry in `runtime/runtime`, kind `decision`, status `open`, title `Box layout YYYY-MM-DD` (today), body the approved table. The JSON gives the entry its topic, which `codescout box check` requires.

```bash
codescout box runtime/runtime add --kind decision --title "Box layout YYYY-MM-DD" \
  --text body - '{"fields":{"topics":["box-layout"]}}' < plan.md
```

The command files the entry, commits it and prints its key.

A rejected box candidate is a separate `decision`. `not_a_box` and `topics` go under `fields`; the topic is the candidate's:

```bash
codescout box runtime/runtime add --kind decision --title "Not a box: <topic>" \
  --text body - '{"fields":{"not_a_box":"<topic>","topics":["layout"]}}' <<< "Rejected YYYY-MM-DD: <reason>"
```

When every row of a plan entry is executed or rejected, close it:

```bash
codescout box runtime/runtime close <entry key> done --text reason - <<< "all rows executed or rejected"
```

Then run `codescout box check`; it must print no findings for the plan entry.

## Rules

- Read the output of every call before the next one. A claim about a box needs the line you read.
- The plan names a template only if `codescout box new` or a skill folder lists it.
- A source that the script marks `archive` or `no-box` is never migrated into a box.
- Commit only the paths a command prints, by exact name.
