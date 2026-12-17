# Findings: per-finding detail

This file holds the per-finding detail of section 2 of `SKILL.md`.

A known note makes no plan row (`references/execute.md`, "Known rejections"). A layout note's finding is `layout-note`, its `source` the collection address. `<a> repeats its box name; move it: codescout box mv <from> <box>/<name>`: pick from the boxes the root view lists; propose a default box first. `<a> is a skill's collection; move it: codescout box mv <from> <to>`: the target `mv:<to>` is given. `<list> carry the same summary; edit the readme of each`: no target, one `summary:<new first sentence>` row per collection of the list, the operator writes the sentence at the gate.

The `bug-file` rows of one folder whose `archive` is null make ONE plan row: `source` the folder (`docs/issues/`), shape `bug-file`, the reason with the count of files.

Precedence: a script row with `archive` set (`idle-no-reader` or `terminal-status`) gets target `archive`, also when its shape is `document`, unless the operator gives it another target at the gate; its reason is the `archive` value. Another target replaces the proposed one in the filed row: a row the script marks `archive` that the operator keeps gets `no-box` or a box target. The archive move itself belongs to the tracker hygiene sweep. `no-box` is the plan's own verdict for a source that fits no box; the script never prints it.

A `new:` row for a box candidate adds the line `**Grown from:** [[runtime-runtime]]` to the new readme. The topic's open entries move with `codescout box <from> promote <entry> --to <box>/<collection>`, one call per entry.

`unused box` skips a collection whose folder `git check-ignore -q <dir>` reports as ignored (exit 0): its git log says nothing about use.

A script row with shape `ledger` whose rows only project the frontmatter of files on disk, such as a params index of a folder, is a view and not state. Before you plan a move, compare its rows with those files once, read-only. When they match, propose `archive` and let the files be the index: a move would only make a second copy to keep in step.

## Findings of boxes and changes

| Finding | Detect | Proposed row |
|---|---|---|
| box without a rule | a key of `boxes[]` with no rule by the order of `references/boxes.md` ("The rule of a box") | `summary:<sentence>` with the box key as `source`; the operator writes the sentence at the gate |
| empty box | a key of `boxes[]` whose `collections` is empty in `codescout box --json` | `archive` with the box key as `source`: remove its readme (`references/execute.md`) |
| unplanned change | a change that `layout_changes.py` lists and no row of the newest plan entry made | no plan row: one gate line per change (`references/boxes.md`, "Unplanned changes") |

An empty box gets no `box without a rule` row. In `record`, an `empty box` row has finding `empty-box` and a `box without a rule` row has finding `no-rule`.
