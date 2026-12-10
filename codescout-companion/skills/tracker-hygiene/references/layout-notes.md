# D15 layout-note

Read this when D15 fires (checked every sweep). D15 only reports; the move belongs to `box-layout`.

**Input.** The `layout_notes` array of the top-level `codescout box check --json`. Each note has one of three shapes:

- `<a> repeats its box name; move it: codescout box mv <from> <box>/<name>`
- `<a> is a skill's collection; move it: codescout box mv <from> <to>`
- `<list> carry the same summary; edit the readme of each`

**Finding.** Evidence pair: "declared: five default boxes (`codescout`, `quality`, `knowledge`, `runtime`, `knowledge-log`); observed: <the note>". Proposed fix: run `codescout-companion:box-layout`. Confidence: high.

The sweep writes no move and no record: it relays each note that is not known as printed and never runs `codescout box mv`. An empty `layout_notes` is no finding.

**Known notes.** Before the findings, read the rejections when the collection `codescout/layout` exists: `codescout box codescout/layout list --all --decision rejected --finding layout-note`. The call prints each row's status. `--all` is required: it includes a row closed as `mined`, which `list` without it hides. With no `codescout/layout` collection, no note is known: skip the call, which errors on a missing collection.

A note is known when every collection address it names has a `layout-note` row with `decision` `rejected`. The addresses come from the text of the note: `<a> ...`, or the comma list of a same-summary note. A deferred row is never known. A row with status `dropped` is not a rejection that stands: skip it. A row closed `mined` still makes its note known.

A known note is not a finding and does not count toward the streak. The sweep prints it as one line of the sweep text: `known: <note> rejected <date> [[key]]`. `layout_notes` that are all known is no finding.

What the operator's answer means: approve: the sweep entry lists the note and the operator runs `box-layout` after the sweep; Phase 5 applies nothing for D15.
