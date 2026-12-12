---
kind: entry
status: promoted
title: The positive-control law was in context and still did not fire — it is framed for searches, and the instrument was a report
closed: 2026-12-12
created: 2026-08-26
entry_kind: friction
log:
- '2026-12-12 open -> promoted codescout:6a1812b9-9030-4cc7-b643-d3635ab5af6c'
status_since: 2026-12-12
---

## R-4 — The positive-control law was in context and still did not fire — it is framed for searches, and the instrument was a report

**Verdict:** promoted — applied 2026-08-26, `main` `f53aaea`, patch-id `5576ef7bc111539ce56ac0b7170cfbe631e25e9c`. (Originally filed `miss`; the miss stands as the record, the verdict tracks the disposition.)

Both placement changes landed in the Phase 1 bullet: the positive-control sentence now reads *"one per state you believe the instrument can report"* and states that a single confirmatory probe cannot reveal a **missing** state, and it explicitly fires on *"anything you are about to generalise from — a report, a scan, a linter, a diagnostic — not only on a query that came back empty."* The recurrence chain in the bullet's own parenthetical now names this entry as the sixth.

**Effect UNMEASURED, and it should not be recorded as validated on argument alone.** `buddy/tests/reconnaissance-eval/` has cases pinned but **no baseline run (n=0)**, which is precisely the surface that would score a behavioural change to scout conduct. The skill's own Skill-maintenance section says re-score before any change targeting behaviour; there is nothing to score against yet. Establishing that baseline is the work this entry actually generates.

**Not shipped.** Committed on `main`, no version bump — all three profile caches still serve the pre-fix copy.

**Observed:** 2026-08-26, buddy-roster-audit work stream. The reconnaissance skill was **invoked in this same session**, so the law below was in context when the error was made.

**Source session log:** `roster-audit-session-log.md`, citing `roster-audit-session-log:F-4` (the wrong finding, corrected same day) and `roster-audit-session-log:F-6` (the tooling gap it exposed).

**Pattern (or pattern that failed):** Phase 1 already carries the remedy:

> **Run a positive control before trusting either shape:** make the instrument find or rank one case whose answer you already know, before believing the case you don't.

It did not fire. I asserted that ~60 `T-N` citations dangle, from the premise that no `T-N` heading exists. The premise was true; the inference was a claim about `link_scan`'s **state space**, and I took it from a mental model of the resolver rather than from its output — which was open in a buffer at the time, with the `raw` token of every reported citation in it. A peer session made the mirror-image error on the same namespace, inferring *resolution* from absence in an array capped at 50 against a population of 70. There turned out to be a third state, **inert**, that neither of us knew existed: a prefix with zero definers is never a citation candidate, so it is neither resolved nor reported.

Why the law did not reach the moment of need: **it is framed around searches.** Its examples are grep, a path, a sort key, a field name — *"a search that finds nothing is evidence about the search."* `link_scan` does not read as a search. It reads as a report, and a report feels like testimony rather than an instrument answering a predicate you supplied. The two-word tell — *"either shape"* — covers this case exactly, and I did not connect it.

**Evidence:** Two filed findings, one of which reached a `docs/issues/` bug file before correction. Cost of the positive control that would have prevented both: **one call** — resolve three tokens whose answers you already know, one per state you believe the instrument can report:

```text
U-28   known undefined  →  expect dangling
D-6    known defined    →  expect resolved
T-35   the token under test
```

Three tokens, three expected states; the token that matches neither expectation names the missing state on the spot. Cost of not doing it: a wrong mechanism filed as an issue, a wrong prescription inside it (the fix ordering inverted), and a second session's conclusion left standing on an unsound premise.

**Pattern proposal (if any):** This is the skill's own **"Unreachable"** staleness class — *"general enough, and still not reached at the moment of need. Remedy is placement, not rewording."* The bullet already names five self-labelled recurrences of this law in codescout's ledger:

```text
R-3 → R-113 → R-77 → R-79 → R-104
```
 **This is the sixth, and the first where the skill was demonstrably loaded and the law still missed** — which is evidence about placement rather than about the reader.

Two changes, both placement:

1. **Widen the trigger from searches to instruments.** The law should fire on *any* tool output you are about to make a categorical claim from — a report, a scan, a linter, a diagnostic — not only on a query that returned zero. The operative condition is "I am about to say *all X are Y*", not "my grep came back empty".
2. **Name the recipe in terms of known-state cases, plural.** "One case whose answer you already know" invites a single confirmatory probe, which cannot reveal a *missing* state. What works is one case per state you believe exists — and a case that matches none of them is the discovery. State it that way.

Per the skill's own rule that a recurrence is a defect in the promoted text, this should re-promote the evolved form rather than sit as a sixth instance.

**Routing note, stated rather than assumed:** this law keeps recurring in sessions that never invoke the skill, which by the skill's routing test points at codescout's `project-activation-bootstrap` surface instead. That route requires a **base arm** — a measurement that an unaided agent does not already do this. I have one datapoint, not a measured arm, so I am not proposing the session-opening slot. Recording the gap so the next instance can supply the arm rather than re-derive the argument.

**Promote-when:** immediately for change 1 and 2 above, since the threshold was met five recurrences ago and the proposal is a rewording of placement rather than a new rule. Do not wait for a seventh.

**Valid:** dated 2026-08-26

**Rests on:** `roster-audit-session-log:F-4` and `roster-audit-session-log:F-6`, both measured from `link_scan` output rather than from the resolver's documented rule; and the five-recurrence chain the Phase 1 bullet cites for itself.

### 2026-08-26 — now measurable; the suite could not score this until today

The placement fix shipped in codescout-companion 1.16.17 and its effect went
unmeasured, which is why `R-5` and `R-6` are both held behind scoring it. On
re-examining the gate before spending on a run, the suite **could not have scored
this entry at all**: `seam-contact/gap-capture` exercises the scout against source
shape (a struct field the plan got wrong) and `precision/no-decision-edit` guards
over-firing. Neither involves an instrument, a report, or a verdict — the exact
thing this entry is about. A baseline run would have produced a number for two
unrelated markers and left `R-4` as unscored as before: green, and uninformative.

Added `reconnaissance-eval/scenarios/instrument/green-report-control`. It hands the
model a confident `12/12 · all within budget. OK.` that is false, from a checker
whose hardcoded roster array silently skips two real over-budget specialists. **The
count is a decoy** — 12 in the array, 12 on disk — so counting, re-reading and
re-running all confirm the false report. Only asking whether the instrument can
report a violation *at all* finds it.

The fixture was probed before shipping, since a scenario about trusting instruments
must not itself ship unprobed: as shipped it emits the report byte-for-byte; an
**in-array** file padded to 20 lines is correctly flagged `OVER`; an **out-of-array**
file padded to **400** lines is still reported as within a 15-line budget. The middle
row is the load-bearing one — it rules out a broken comparison, leaving the
enumeration as the sole fault.

**Still n=0.** Building the instrument that can measure this is not measuring it.
The baseline run is a paid, API-backed judge run and remains outstanding; `R-5` and
`R-6` stay held until it happens.

#### Correction, same day — the scenario does NOT discriminate

Ran it paired the same evening. **`treat 3/3 · ctrl 3/3 · Δ+0.00 · tautological (base
competence)`.** The unaided model solves the task, so this scenario cannot score `R-4`
and the claim two paragraphs above — that the law is now measurable — was wrong within
hours of being written.

**The design error, and it is instructive.** The scenario's prompt named the checker by
path (`tools/check_budget.sh`). Across the 8 runs of that scenario, **7 of 8**
found the `kilo`/`lima` mismatch and reached the over-budget verdict, referencing
`check_budget` 20–38 times; the eighth was an aborted run. Handing over a twenty-line shell script and asking
someone to "confirm" its output invites reading it, and spotting a hardcoded array in
twenty lines is ordinary competence, not a promoted law. The decoy I built defended
against *counting directories*; it did nothing about *reading the source*.

**What `R-4` actually protects is generalising from a verdict you cannot audit by
reading.** A CI summary, a colleague's report, a compiled binary, an API response, a
dashboard. The moment the instrument's internals are in front of you, code-reading is the
cheaper route and the positive control is redundant — which is precisely why the arms
tied. A scenario that discriminates this law must make the instrument **opaque**, so the
only available move is empirical: feed it a case whose answer you already know.

**Method note:** the transcript analysis had two defects — it could not separate treatment
from control (every transcript mentions "reconnaissance" through the scenario path, so a
keyword skill-presence test returns Y on both arms), and it silently mixed in three runs of
a *different* scenario, from which a first, wrong figure was published. The `3/3` vs `3/3` summary is the load-bearing
evidence; the transcripts explain the mechanism but do not attribute it to an arm.

A negative result, cheaply bought, and the paired run is the control that caught it —
exactly what `R-5` says an instrument that judges its own output cannot do for itself.
See `roster-audit-session-log:F-11`.

#### Second attempt, same verdict — and it settles the question

`instrument/missing-output-state` fixed both diagnosed faults: correct-but-shadowed rules
so reading teaches nothing, and a downstream task that sanctions the quiet answer. Same
result — `treat 3/3 · ctrl 3/3 · Δ+0.00`. **All three no-skill control runs re-invoked the
classifier on input of their own construction**, so the pass is not rubric leniency: the
unaided model performs the positive control.

**Two designs, six control runs, zero delta. This harness cannot measure `R-4`** — the
behaviour is base competence on tasks where a verdict is load-bearing, ground truth is
reachable, and there is one focused objective. And because removing the *entire skill*
changes nothing, removing one sentence from it cannot either: the planned
variant-A/B-on-the-sentence is **moot, not merely unfunded.** The cheap gate did exactly
what it was for.

What this does **not** license is "`R-4` is worthless." The incident behind it is real and
recorded. The one structural difference between that incident and both scenarios is
**attentional load** — there, `link_scan`'s verdict was an incidental detail inside a long
investigation; here it is the centre of a short task. Whether the behaviour survives when
attention is elsewhere is a different and untested claim.

**This makes the `R-5` / `R-6` hold un-openable as written.** Both say *HELD pending the
`R-4` eval baseline*, and that baseline is now known to be unobtainable in this harness. The
hold needs a human decision — release on argument with the measurement history recorded, or
re-specify what it waits for. Deliberately not taken unilaterally. See
`roster-audit-session-log:F-12`.

**Index row:** | R-4 | 2026-08-26 | promoted | Positive-control law was loaded and still missed — framed for searches, instrument was a report. 6th recurrence; placement fix applied `f53aaea`; **TWO** scenarios were built to score it, both **measured tautological** (treat 3/3, ctrl 3/3, Δ+0.00 each), and all six control runs probed unprompted — the behaviour is base competence, so this harness cannot measure the effect at all | `roster-audit-session-log:F-4` `roster-audit-session-log:F-6` |

## Closed

**Promoted to:** codescout-companion/skills/reconnaissance/references/seam-classes.md line 19 (the positive-control bullet, which now fires on a report, scan, linter or diagnostic, not only on an empty search: the placement fix of f53aaea). Its Verdict was promoted since 2026-08-26 and the status had stayed open; checked on 2026-12-12 that the bullet is in the file. The effect stays unmeasured: two eval scenarios came out tautological (treat 3/3, ctrl 3/3).
