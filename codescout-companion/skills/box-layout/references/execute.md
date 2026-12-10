# Gate, filing and execute: details

Details of three steps of `SKILL.md`: the rules of each target for section 6 (the targets `new:`, `no-box`, `archive` and the merge or refile of a collection), the bootstrap of the root ledger for section 4, and, for section 5, a plan of today and a rejected box candidate. A command that prints a git line commits nothing: run that line, by exact name.

## Targets of section 6

- `new:<template> <box>/<collection>`: `codescout box new <template> <box>/<collection> --title "<title>"`. For a skill-folder template, `<template>` is its folder path. When it prints `NOT DONE` about the `.gitignore` line, commit that line first (the bootstrap check) and repeat. For a box candidate, add the `**Grown from:**` line to the new readme before the commit. Then commit the paths `box new` printed, the readme among them. Then move each open entry of the topic: `codescout box <from> promote <entry> --to <box>/<collection>`, and add `--kind <kind>` when the target declares several kinds.
- `no-box`: the `doc` tool's `move` action, as the findings table says. Its `id` is the document key (the `find` action on the path returns it), never a path. It prints no git line: commit the paths of `stage_together`.
- `archive` row whose source is a flat file: not executed here; the tracker hygiene sweep archives it.
- `archive` row whose source is a collection address: `codescout box <box>/<collection> end`. It refuses a ledger and a collection with an open entry; then tell the operator, no move.
- Merge or refile: `codescout box <from> promote <entry> --to <box>/<collection>` for each open entry (`--kind <kind>` as above). It refuses a closed entry, the same collection as target, and a source whose readme lacks the line `promoted: terminal`; then tell the operator, no move. After a merge, `end` the source when it is a stream with no open entry left. A `summary` widened in a readme is the operator's edit.
- The move of a flat file's or a bug folder's records into an existing collection is not done by this skill. It makes sure the target collection exists.

## Bootstrap of the root ledger

The three steps of the gate, each its own approval:

1. Run `git diff -- .gitignore`. When it holds changes other than the line `/.codescout/derived.db*`, stop and tell the operator; never commit them. Otherwise make sure the file holds that line (without it the next call prints `NOT DONE`) and commit it.
2. `codescout box new runtime --title Runtime`
3. Commit the paths it prints, by exact name.

## A plan of today

- A plan titled with today's date is open: `add` refuses a second one. Change its rows with `codescout box runtime/runtime edit <key> --old '<old row>' --new '<new row>'` (one occurrence per call), then run the git line it prints. If today's plan is closed, `add` refuses and prints a reopen call (`codescout call doc '{"action":"update","id":"<id>","patch":{"status":"open"}}'`); run it as printed, then edit.

## A rejected box candidate

A rejected box candidate is a separate `decision`. `not_a_box` and `topics` go under `fields`, and the topics value is the candidate's own topic, so that the entry never makes another topic a candidate:

```bash
codescout box runtime/runtime add --kind decision --title "Not a box: <topic>" \
  --text body - '{"fields":{"not_a_box":"<topic>","topics":["<topic>"]}}' <<< "Rejected YYYY-MM-DD: <reason>"
```
