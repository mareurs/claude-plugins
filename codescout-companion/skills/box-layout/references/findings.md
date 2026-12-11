# Findings: per-finding detail

This file holds the per-finding detail of section 2 of `SKILL.md`.

A known note makes no plan row (`references/execute.md`, "Known rejections"). A layout note's finding is `layout-note`, its `source` the collection address. `<a> repeats its box name; move it: codescout box mv <from> <box>/<name>`: pick the box from `codescout`, `quality`, `knowledge`, `runtime`, `knowledge-log`. `<a> is a skill's collection; move it: codescout box mv <from> <to>`: the target `mv:<to>` is given. `<list> carry the same summary; edit the readme of each`: no target, one `summary:<new first sentence>` row per collection of the list, the operator writes the sentence at the gate.

The `bug-file` rows of one folder whose `archive` is null make ONE plan row: `source` the folder (`docs/issues/`), shape `bug-file`, the reason with the count of files.

Precedence: a script row with `archive` set (`idle-no-reader` or `terminal-status`) gets target `archive`, also when its shape is `document`, unless the operator gives it another target at the gate; its reason is the `archive` value. The archive move itself belongs to the tracker hygiene sweep. `no-box` is the plan's own verdict for a source that fits no box; the script never prints it.

A `new:` row for a box candidate adds the line `**Grown from:** [[runtime-runtime]]` to the new readme. The topic's open entries move with `codescout box <from> promote <entry> --to <box>/<collection>`, one call per entry.
