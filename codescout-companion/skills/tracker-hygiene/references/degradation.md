# Degradation rules

Read this when a sweep cannot run every detector: missing convention docs, no librarian, no
`link_scan`, an interrupted sweep, or a target that is not the session's home project.

- **No convention docs** → the thin sweep of Phase 1 and the bootstrap-recommendation finding.
- **Librarian unavailable / catalog empty** → skip D4 and D9; say so in the sweep entry, so the
  gap is visible rather than silent.
- **`link_scan` unavailable** (an older codescout build; the action is not present) → skip the
  Phase-5 edge repair; note it in the sweep entry so the graph-repair gap is visible.
- **Interrupted sweep** → safe by construction: nothing applies ungated, the box entry is the
  last write, findings recompute next sweep.
- **Foreign-project sweep (target ≠ session home)** → the catalog detectors (D4, D9) run through
  the `doc` tool (its `list_stale` action, on a binary that has it), which queries only the ACTIVE project and
  takes **no** `workspace=` param. So you MUST
  `workspace(action="activate", path=<target>, read_only=false)` before Phase 2, and confirm the
  response shows `read_only: false`: a read-only activation blocks Phase 5 apply and the box
  bootstrap. Restore the home project before the turn ends. Pinning `workspace=` reaches only the
  file-based detectors (D1, D2, D3, D8 through `run_command`/`read_file`), never the catalog, so
  a pinned-not-activated sweep silently runs at most half the detectors.
