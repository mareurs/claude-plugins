# D15 layout-note

Read this when D15 fires (checked every sweep). D15 only reports; the move belongs to `box-layout`.

**Input.** The `layout_notes` array of the top-level `codescout box check --json`. Each note has one of three shapes:

- `<a> repeats its box name; move it: codescout box mv <from> <box>/<name>`
- `<a> is a skill's collection; move it: codescout box mv <from> <to>`
- `<list> carry the same summary; edit the readme of each`

**Finding.** Evidence pair: "declared: five default boxes (`codescout`, `quality`, `knowledge`, `runtime`, `knowledge-log`); observed: <the note>". Proposed fix: run `codescout-companion:box-layout`. Confidence: high.

The sweep writes no move and no record: it relays each note as printed and never runs `codescout box mv`. An empty `layout_notes` is no finding.

What the operator's answer means: approve: the sweep entry lists the note and the operator runs `box-layout` after the sweep; Phase 5 applies nothing for D15.
