---
kind: entry
status: done
title: Spec testing sections assert on the harness, and harness claims go unscouted
closed: 2026-12-24
created: 2026-07-28
entry_kind: friction
log:
- '2026-12-24 open -> done codescout:f89fb351-d513-4860-a36f-08913d1233cd'
status_since: 2026-12-24
---

## R-1 — Spec testing sections assert on the harness, and harness claims go unscouted

**Verdict:** hit

**Observed:** 2026-07-28, subagent bootstrap injection work stream
(`codescout-companion` hooks — adding the `PROJECT BOOTSTRAP` triad to
`SubagentStart`).

**Source session log:** `docs/trackers/archive/subagent-bootstrap-session-log.md`,
citing `subagent-bootstrap-session-log:F-1`, `subagent-bootstrap-session-log:F-2`,
`subagent-bootstrap-session-log:F-3` and `subagent-bootstrap-session-log:W-1`.

**Pattern:** The scout fired between committing a design spec and invoking
`writing-plans`. It read both the production code the spec changes
(`subagent-guidance.mjs`, `lib.mjs`, `detect.mjs`, the worktree guard pair) *and*
the test files the spec names as exemplars. The second half is what paid. All
three defects were in the spec's Testing section — a cited exemplar that does not
demonstrate the technique it is cited for (`subagent-bootstrap-session-log:F-1`),
a fixture that cannot produce the state it asserts
(`subagent-bootstrap-session-log:F-2`), and an undecided strategy where two
sibling suites diverge (`subagent-bootstrap-session-log:F-3`). The design body — channel choice, payload composition, root
resolution, sibling-hook interaction — survived the scout unchanged.

The asymmetry is the finding: design decisions had been argued through in
brainstorming dialogue, so they were already stress-tested. The test table was
written straight to disk and never questioned. Scout coverage that stops at "the
code under change" misses that half entirely.

**Evidence:** Three defects caught pre-plan, zero subagents dispatched.
Counterfactual costed in `subagent-bootstrap-session-log:W-1`: one full plan
revision plus ~3 implementer round-trips.
`subagent-bootstrap-session-log:F-2` is the one that would plausibly have shipped — a case worded
"non-codescout cwd → empty output" passes by vacuity on a configured machine, so
it reads green while asserting nothing. Concretely, `detect.mjs` resolves
`HAS_CODESCOUT` from a routing-config override, `<cwd>/.mcp.json`, then
user-level `.claude.json` / `settings.json`; nothing under `<cwd>/.codescout/`
participates, so no per-project fixture can close that gate.
`subagent-bootstrap-session-log:F-1` would have
surfaced at the first output-shape assertion the implementer tried to write,
because `pre-task-hint.test.sh` — the cited exemplar — only `jq`s `hooks.json`
and never invokes its hook.

**Pattern proposal:** Add a harness bullet to Phase 1's scout checklist —
*"When a plan or spec names a test file as an exemplar, or claims a fixture can
produce a given state, read that test file's body and the detection/config code
the fixture depends on. A cited exemplar is a checkable claim (codescout:R-19 class).
Suites in one directory routinely differ in kind — config-only wiring guards vs.
end-to-end stdin drivers — and a config-only exemplar cannot express
output-shape assertions."*

By the routing test this is **craft-shaped**: it would not mislead a different
project, since "read the exemplar you cite" holds in any repo. The specific fact
that `HAS_CODESCOUT` is config-based is project-shaped and belongs in the
`reconnaissance` memory topic if it recurs.

**Promote-when:** 2 more datapoints of the same shape — a spec or plan citing an
unread exemplar, or asserting a fixture that cannot produce the asserted state.
This repo is hook-heavy and its per-hook suites deliberately differ in kind, so
the shape should recur here. If it recurs *only* in hook work, keep it
project-scoped in the `reconnaissance` memory topic rather than promoting to
`SKILL.md`.

**Index row:** | R-1 | 2026-07-28 | hit | Spec testing sections assert on the harness; scout the cited exemplar, not just the code under change | `subagent-bootstrap-session-log:F-1` `subagent-bootstrap-session-log:F-2` `subagent-bootstrap-session-log:F-3` `subagent-bootstrap-session-log:W-1` |

## Closed

A general habit that names nothing of this repository. Read the test file and the fixture that a plan names as its example.
