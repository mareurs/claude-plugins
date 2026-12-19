---
box: codescout
collection: layout
lifetime: ledger
version: 1
commit: new-entries
summary: the proposals of the box-layout skill with the operator's decision, to count across projects
entry_kinds:
- proposal
- friction
fields:
  project:
    type: scalar
  finding:
    type: enum
    values:
    - layout-note
    - homeless
    - unused
    - misused
    - redundant
    - candidate
    - no-box
    - unplanned
    - empty-box
    - no-rule
    - other
  source:
    type: scalar
  target:
    type: scalar
  proposed_target:
    type: scalar
  decision:
    type: enum
    values:
    - approved
    - changed
    - rejected
    - deferred
  outcome:
    type: enum
    values:
    - done
    - refused
    - none
statuses:
  open: open
  mined: terminal
  dropped: terminal
initial_status: open
key_style: dated
hot_cap: 12
---

# {title}

The proposals of the `codescout-companion:box-layout` skill and the operator's answer to each. The skill adds the entries; a later run reads them to count which proposals the operators keep.

## What goes here

- `proposal`: one per row of a plan, filed once after the run with the decision and the outcome. Plan rows use the title `<project>: <finding> <source>`. An unplanned entry records one event identified by Git commit, source and target. `target` is `<box>/<collection>` (an existing collection takes the records) or starts with `mv:<box>/<collection>`, `new:<template> <box>/<collection>`, `summary:<new first sentence>`, `archive` or `no-box`. For `decision: changed`, `target` is the operator's and `proposed_target` is the skill's. The body is the operator's reason in one line. Use `finding: other` for a layout issue outside the named finding categories and describe it in the reason.
- `friction`: a call that the skill or the binary cost, in the form of the `frictions` collection: what happened, what was done.

## How an entry ends

- `mined`: a later run counted the entry.
- `dropped`: nobody will act on it. The entry says why in one line.
