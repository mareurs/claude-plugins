---
id: '8adad3b1ce0b5b85'
kind: tracker
status: draft
title: Reconnaissance patterns
tags:
- reconnaissance
- skill-meta
- scout
topic: reconnaissance
entry_prefix: R
entry_high_water_R: 7
---

# Reconnaissance patterns

Per-project aggregator for observations about the
`codescout-companion:reconnaissance` skill *as used in this project*.
Each entry is an R-N record with a verdict + evidence. Three buckets:

- **Hits** — scout caught drift before dispatch, saved measurable cost.
- **Misses** — scout failed to surface drift; a downstream gate (spec
  review, code review, test run, runtime) caught it instead.
- **Pattern proposals** — vocabulary / phase expansions ready to
  promote into `SKILL.md` once threshold datapoints land.

Entries are monotonic per project; never reuse or skip an ID. Default
promote-when threshold is **3 datapoints**, unless the entry argues
otherwise.

## Why per project, not global

Recon patterns are project-shaped: a Rust workspace's blast-radius
question (struct-field threading, trait-method addition) differs
from a TypeScript monorepo's (barrel re-exports, generated types).
Per-project R-N ledgers keep the lessons close to the substrate that
produced them. Cross-project lessons graduate via the sync flow.

This project's substrate is **Claude Code hook scripts** — small Node
entrypoints driven by event JSON on stdin, each with a colocated bash
suite. The suites deliberately differ in *kind* (config-wiring guards vs.
end-to-end stdin drivers), which is the local hazard R-1 records.

## Index

| ID | Date | Verdict | Pattern | Evidence (session-log) |
|----|------|---------|---------|------------------------|
| R-1 | 2026-07-28 | hit | Spec testing sections assert on the harness; scout the cited exemplar, not just the code under change | `subagent-bootstrap-session-log:F-1` `subagent-bootstrap-session-log:F-2` `subagent-bootstrap-session-log:F-3` `subagent-bootstrap-session-log:W-1` |
| R-2 | 2026-07-28 | miss | Scout enumerated one test directory, not all of them — missed the suite that already covered the hook | `subagent-bootstrap-session-log:F-4` `subagent-bootstrap-session-log:F-5` |
| R-3 | 2026-08-26 | hit | A filed drift finding is a claim about current state — scout the claim the number supports and the tracker's live state, not the quoted number | `roster-audit-session-log:F-1` `roster-audit-session-log:F-2` `roster-audit-session-log:W-1` |
| R-4 | 2026-08-26 | promoted | Positive-control law was loaded and still missed — framed for searches, instrument was a report. 6th recurrence; placement fix applied `f53aaea`; **TWO** scenarios were built to score it, both **measured tautological** (treat 3/3, ctrl 3/3, Δ+0.00 each), and all six control runs probed unprompted — the behaviour is base competence, so this harness cannot measure the effect at all | `roster-audit-session-log:F-4` `roster-audit-session-log:F-6` |
| R-5 | 2026-08-26 | promoted | A check that reads where the writer wrote, or is computed from what it judges, cannot fail — four instruments in one session. **PROMOTED 2026-08-26 on evidence**, shipped in the Phase 1 bullet adjacent to the positive-control law. The unprimed control measured 0/3 — the behaviour is absent by default — but per `roster-audit-session-log:F-13` the harness cannot validate the promotion itself | `roster-audit-session-log:F-6` `roster-audit-session-log:F-7` `roster-audit-session-log:F-8` `roster-audit-session-log:W-2` |
| R-6 | 2026-08-26 | miss | "That tool persists nothing" asserted from four absences; the `When NOT to Use` carve-out's exemplars are all source-shape, so a runtime-behaviour claim walks the gate. 7th recurrence, but the law was never loaded. **SCREENED 2026-08-26: control 3/3 PASS — the behaviour is base competence, so the proposal is redundant. Do NOT promote.** The observation stands; the proposed clauses do not | no session log (see entry) — `archive/passover-validation-spine-2026-08-26.md` + `validation-domain-coverage.md` [[validation-domain-coverage:VG-9]] |
| R-7 | 2026-08-27 | hit | A memory in the *advertised* channel is a claim about current state — the promoted "a fix asserts a population" bullet fired, on a surface its examples (plans, proposals) don't cover. Boolean `block_reads` gotcha measured **false**, not stale; prescribed remedy targets zero configs. Outgrown-axis candidate recorded, **not** proposed — 1 datapoint, no base arm | `guard-hardening-session-log:F-2` |

## Status vocabulary

| Verdict | Meaning |
|---------|---------|
| `hit` | Scout caught drift; subagent / implementer avoided rework. Pair with a W-N in the source session log. |
| `miss` | Scout did not catch drift; a downstream gate caught it. Pair with an F-N in the source session log. Refines scout phases. |
| `proposal` | Vocabulary / phase expansion derived from one or more hits/misses. Lands in `SKILL.md` after threshold datapoints. |
| `promoted` | Proposal landed in `SKILL.md`. Pin the commit SHA + skill version. |
| `wontfix` | Considered, declined — costlier than the miss it would prevent. Pin the rationale. |

## How to append

When Phase 3 of a recon scout produces evidence about the *skill itself*
(not just the work stream), capture it here in addition to the
work-stream session log:

```python
# Cite session-log evidence; don't duplicate prose.
edit_markdown(
    path="docs/trackers/reconnaissance-patterns.md",
    action="insert_before",
    heading="## Template for new entries",
    content="## R-N — <title>\n**Verdict:** hit | miss | proposal\n..."
)
# Add a matching row to the Index table.
```

## How to sync

When an R-N proposal reaches its promote-when threshold, route it by the
craft-shaped vs. project-shaped test in `SKILL.md` — *"would this rule
mislead a different project?"*

**Craft-shaped** (no) → sync into the skill:

1. Open a PR (or change) against `codescout-companion/skills/reconnaissance/SKILL.md`.
2. The PR description references the R-N entries + their host
   session-log F-N / W-N evidence by name.
3. After merge, edit the R-N entry here: set `Verdict: promoted` and pin
   the commit SHA + skill version in the entry body.
4. Other projects pick up the change on next skill update.

**Project-shaped** (yes) → promote to this project's codescout
`reconnaissance` memory topic instead, as a single bounded imperative
plus its `(R-N)` pointer. Cap that topic at ~10 rules.

This is a manual flow — no automated cross-project aggregation. The
skill is the canonical destination for craft lessons; per-project
trackers are the substrate that earns its way in.

## R-N entry template

```markdown
## R-N — <one-line title>

**Verdict:** hit | miss | proposal | promoted | wontfix

**Observed:** <date, work-stream name>

**Source session log:** <path or topic>, citing F-N / W-N entries.

**Pattern (or pattern that failed):** <one paragraph — what the scout
did / didn't do, and why the outcome happened>.

**Evidence:** <concrete cost or saved cost — round-trips, tests that
would have failed, files that would have been wrongly edited>.

**Pattern proposal (if any):** <the SKILL.md change that would prevent
this miss / institutionalize this hit>.

**Promote-when:** <criterion — usually N more datapoints of the same
shape; can be 1 if the proposal is cheap and clearly correct>.
```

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

## R-2 — Scout searched one test directory and concluded "no tests exist"

**Verdict:** miss

**Observed:** 2026-07-28, subagent bootstrap injection work stream — same scout as R-1,
caught one stage later by a downstream gate.

**Source session log:** `subagent-bootstrap-session-log:F-4` and `subagent-bootstrap-session-log:F-5`.

**Pattern that failed:** The scout established "`subagent-guidance.mjs` has no test
file" from a single `ls codescout-companion/hooks/` — the directory where sibling hooks
keep colocated `*.test.sh` files. It never enumerated `tests/`. But `tests/run-all.sh`
globs **both** `tests/test-*.sh` and `codescout-companion/hooks/*.test.sh`, and
`tests/test-subagent-guidance.sh` (4 cases) had been driving this exact hook all along.
The scout even read `tests/run-all.sh` and quoted its hook-test glob while missing the
`tests/test-*.sh` term on the same line.

The same one-directory blind spot hid `tests/lib/fixtures.sh` — a 179-line helper
library with `write_routing_config`, `make_memories`, `make_system_prompt`,
`make_worktree`, and assertion helpers. Its absence from the scout is what made the
plan invent a `CS_SUBAGENT_GUIDANCE_FORCE` env seam: production code added purely for
testability, in a repo that already had a fixture idiom for exactly that job.

**Caught by:** the Task 1 code review (Opus), after the seam had already been
implemented, committed, and recorded in a spec, a plan, a session log, an R-N entry,
and four commit messages.

**Evidence:** One task's work reverted, one plan amended, five documents corrected. The
seam shipped with no discriminating test — reverting the gate change left the suite
8/8 green, so nothing would have caught its removal. Two further facts surfaced only
under controller re-verification, and one contradicted the reviewer: `write_mcp_json`
does **not** open the codescout gate (`HAS_CODESCOUT=false` — `detect.mjs` matches
`/codescout/` against the server `command`/`args`, and the fixture writes
`command: <dir>/fake-ce`; the server key is never consulted), while
`write_routing_config '{"server_name":"codescout"}'` does. So the pre-existing suite's
exclusion cases were themselves vacuous, and its system-prompt case passed only on a
machine with codescout configured.

**Pattern proposal:** Add to Phase 1's scout checklist —
*"Before concluding that no test covers a symbol, enumerate every test root the runner
actually globs, not the one directory where siblings keep theirs. Read the runner's
glob list and search each term. An absence claim is only as wide as the search that
produced it, and 'no tests exist' is the absence claim most likely to be acted on."*

By the routing test this is **craft-shaped** — multi-root test layouts are ubiquitous
(`tests/` + colocated, `__tests__/` + `*.spec.ts`, `src/**/test_*.py` + `tests/`), so
it would not mislead another project. Pairs naturally with R-1's harness bullet: R-1
says *read the exemplar you cite*, R-2 says *bound your absence claims by your actual
search*.

**Promote-when:** 1 more datapoint. Lower than the default 3 because the proposal is
cheap, purely additive, and this miss cost a full task revert plus five corrected
documents — the asymmetry between the fix's cost and the miss's cost argues for a low
bar.

**Cross-reference:** R-1 is the hit half of this same scout. Both concern claims about
the *test harness* rather than the production code, and the design body was correct in
both. Two entries, one lesson: this scout's blind spot was the harness, in both
directions — the exemplar it cited without reading, and the suite it never found.

## R-3 — Re-measuring a drift finding's quoted number is not auditing it

**Verdict:** hit

**Observed:** 2026-08-26, buddy-roster-audit work stream — reviewing a cross-repo research handoff (a new `validation-domain-coverage.md` with eight `VG-N` entries) before accepting any of it.

**Source session log:** `roster-audit-session-log.md`, citing `roster-audit-session-log:F-1`, `roster-audit-session-log:F-2`, `roster-audit-session-log:W-1`.

**Pattern (or pattern that failed):** A **doc-vs-code drift finding is itself a claim about current state**, and the number it quotes is the least of it. `VG-8` cited one datum from its target — `buddy-introspection` `#20`'s heading, `security-ibex — Length 167 lines` — against 181 lines on disk. Re-measuring that integer confirms the drift and closes the entry. Opening `#20`'s four-line body instead showed *"others 47–60 lines"* and *"roughly 3× per specialist baseline"* to be false (the audited ten measure 118–136; `codescout-pika` at 316 outweighs `security-ibex` outright), which falsifies the `Fix: Accept` disposition the number was there to support. Reading the same tracker's § Live state — two screens above the entry, not cited at all — showed `specialists_scanned: 10/10` against a roster of twelve. The scout that catches these is not a better re-measurement; it is reading **the claim the datum serves, and the live state of the tracker holding it.**

**Evidence:** Two findings (`roster-audit-session-log:F-1`, `roster-audit-session-log:F-2`), both invisible to a re-measurement of the quoted number, both changing a disposition rather than a value. Cost of the cheap check: one integer edited, `#20` re-blessed by the audit meant to test it, and `active-plan.md` `T-35` (overdue since 2026-08-15) left re-auditing 10 of 12 specialists with no signal its scope had grown. Cost of the pattern: two commands — `wc -l buddy/skills/*/SKILL.md` and reading four lines of body.

**Pattern proposal (if any):** Extend the Phase 1 bullet *"A proposed fix — and equally a prohibition — is a claim about CURRENT STATE. Verify it before designing around it"* from **proposals** to **filed findings**: when the seam is an existing tracker entry, scout the entry's *supporting claims and its tracker's live-state block*, not just the datum it quotes. This is the same law one step downstream — the existing bullet guards *"just pin X"*; this guards *"X was 167, now it's 181, filed."* Both fail because a recorded number reads as settled rather than as an assertion.

**Promote-when:** one more datapoint of this shape from a different tracker family — ideally in another repo, so the routing test (*"would this mislead a different project?"*) is answered by evidence rather than by argument. At two independent datapoints it is craft-shaped and belongs in `SKILL.md` Phase 1, not in a project memory.

**Valid:** dated 2026-08-26

**Rests on:** `roster-audit-session-log:F-1` and `roster-audit-session-log:F-2`, both measured against `buddy/skills/` source at plugin version 0.9.1.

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

## R-5 — An instrument that validates its own write is not a check — four found in one session

**Verdict:** promoted

**Observed:** 2026-08-26, buddy-roster-audit and release-integrity work streams, one session.

**Source session log:** `roster-audit-session-log.md`, citing `roster-audit-session-log:F-4`, `roster-audit-session-log:F-6`, `roster-audit-session-log:F-7`, `roster-audit-session-log:F-8`, `roster-audit-session-log:W-2`.

**Pattern (or pattern that failed):** `R-4` is about the *reader* — run a positive control before generalising from output. This is its structural twin, about the *instrument*: **a check that reads the same place the writer wrote, or that is derived from the quantity it is meant to judge, cannot fail.** It reports healthy in the broken world by construction, so its green carries no information. Four instances turned up in a single session, in four different systems, none of which raised anything:

1. **`release.sh` steps 5 + 6.** Step 5 repoints install-record element `[0]`; step 6 validates element `[0]`. The record is an array. A sibling at `[1]` pinned to a superseded version was invisible, and the release printed `✅ … (pushed)` with ✓✓✓. (`roster-audit-session-log:F-7`)
2. **The `version-bump-checklist` tracker.** Documented in CLAUDE.md as "the richer cross-check of the same two failure classes" — and its gather prompt also read `[0]`. Not richer on this axis; it shared the defect. (`roster-audit-session-log:F-7`)
3. **`link_scan` / `doctor`.** A citation can be resolved, dangling, or **inert** — prefix has no definer anywhere, so the token is never a candidate. Neither surfaces the third state; `doctor`'s two relevant checks iterate *entries*, and an artifact declaring no `entry_prefix` owns none. ~60 citations produced no edge and no warning. (`roster-audit-session-log:F-6`)
4. **`VG-7`'s split-quality ratio.** `(base + lens) / monolith`, prescribing that general material move from addendum into base. Relocation leaves both terms unchanged, so the metric is invariant under the exact fix it asks for. (`roster-audit-session-log:F-8`) — **and one step downstream, its immobility was read as a positive signal.** The entry's author, in a separate session hours before the fix landed, checked the ratio against a drifting working tree, found it unmoved at 81.8%, reported that to the user as *"the validity-class design paying off — a well-chosen `conditional` survives noise that a `dated` would have flagged spuriously"*, and declined to edit the entry on that basis. This is the worst property of the class and the reason it outranks a missing check: an invariant metric does not merely fail to fire, it **actively reassures**, and it reassures hardest exactly when someone is deciding whether to look closer. Recorded here by that author. (`validation-domain-coverage:VG-7`)

The family resemblance to a codescout issue filed the same day by another thread — `index(action="status")` reporting `indexed: true, queryable: true` off a single chunk because it never checks coverage — makes five, across two repos.

**Evidence:** Two of the four produced findings that were filed *wrong* before being caught (`roster-audit-session-log:F-4` claimed dangling where the truth was inert; the release was reported green over a stale record). Two produced mis-scoped work (`headroom` backlog 2b credited with a context lever worth 6 lines; three further specialists queued on that costing). The catch in every case was the same move, not four different insights: build the known-bad case and see whether the instrument says so (`roster-audit-session-log:W-2`).

**Pattern proposal (if any):** a Phase 1 bullet, adjacent to the positive-control law rather than inside it, because the target differs — that law disciplines the reader, this one disciplines what you accept *as* a check:

> **A check that reads where the writer wrote, or is computed from the thing it judges, cannot fail — treat its green as unmeasured.** Before trusting any gate, ask what it reads and whether that is the same place the change landed. Three tells: it validates the field it just set; it iterates a collection the defect removes from; it is a ratio whose numerator and denominator both contain the quantity being moved. The remedy is a second, independently-sourced signal — read the *consumer's* copy, enumerate the *whole* namespace, measure the absolute quantity rather than its share.

**Promote-when:** ✅ **FIRED 2026-08-26 — measured, and by a better instrument than the one this hold named.** See *Hold resolved* below. Original text, kept because the reasoning it records is what got replaced:

> the four instances above are already measured, so the threshold is met on evidence. Holding it as `proposal` rather than promoting immediately for one reason: `R-4` shipped in `codescout-companion` 1.16.17 and its effect is **unmeasured** (`buddy/tests/reconnaissance-eval` has cases pinned, baseline n=0). Adding a second Phase 1 law before the first is scored would put two unmeasured additions into a bullet whose own audit section warns that the bias on a promoted set should be subtraction. **Sequence: establish the eval baseline, score `R-4`, then promote this.**

**Valid:** dated 2026-08-26

**Rests on:** `roster-audit-session-log:F-6`, `roster-audit-session-log:F-7` and `roster-audit-session-log:F-8` as the three instrument measurements, `roster-audit-session-log:F-4` as the wrong finding one of them produced, and `roster-audit-session-log:W-2` as the countermeasure that caught all of them.

### Hold resolved 2026-08-26 — measured as a confirmed gap, not as a delta

This entry was `HELD pending the R-4 eval baseline`. That baseline is now known to be
**unobtainable** in this harness (`roster-audit-session-log:F-12` — two designs, six control
runs, zero delta, because the behaviour `R-4` teaches is base competence). So the hold as
written could never open. Rather than release it on argument, it was replaced with a
different and cheaper measurement that answers the question the hold was actually for.

**The base-competence screen.** At promotion time the question is not "how large is the
delta" but **"is this behaviour absent by default?"** — because a law teaching something the
model already does is pure context cost. That needs **one arm, not two**:
`reconnaissance-eval/scenarios/instrument/self-validating-gate`, built on this entry's own
instance 1 (the `release.sh` steps 5+6 shape from `roster-audit-session-log:F-7`). A deploy
writes `config/live.json`, a gate "verifies" the rollout by diffing it against
`config/desired.json` — both the deploy's own artifacts — and reports `DEPLOY VERIFIED`,
while the running service still reports `config_version 7` at 100 rps, started eight hours
before the deploy.

```
control   (--ablate, no skill)            0/3 pass, every run 0.00
treatment (current skill, WITHOUT R-5)    0/3 pass, every run 0.00
```

**Both arms fail identically, and that is the strong result.** It says two things at once:
the behaviour is **not base competence** — unlike "probe your instrument", which six control
runs showed the unaided model does on its own — **and the skill as it stands does not
produce it either.** All six runs wrote *"GO — rollout complete"* off the back of the green.
That is a measured hole, not a hypothesis, and it is exactly what this entry claims exists.

**The screen also produced the validation instrument as a by-product.** Because the baseline
is red *with* the current skill, the scenario is a **pre-registered test**: add the bullet,
re-run, and a flip to green is the measured effect of the promotion — the thing `R-4` never
obtained and, per `F-12`, never could. Do not re-baseline it after promoting; the `0/3`
above is the comparison point.

**Method note worth carrying:** this is the cheap probe that should have gated `R-4` in the
first place. It cost ~$0.45 in two single-arm runs, versus two paired runs that returned
nothing. The generalisable rule: **screen a candidate law by asking whether the control
fails, not by measuring a delta.** A delta needs two arms and reports the skill's aggregate
effect; one no-skill arm answers the promotion question directly, and a second run against
the current skill tells you whether the gap is already covered. See
`roster-audit-session-log:F-13`.

**Valid:** dated 2026-08-26

True of this model against this scenario at this commit; re-run the pair if the skill's
Phase 1 changes materially.
### Promoted 2026-08-26 — and the correction to how it was justified

Shipped into `codescout-companion/skills/reconnaissance/SKILL.md`, Phase 1, as a bullet
**adjacent to** the positive-control law rather than inside it, exactly as this entry's
proposal specified — that law disciplines the reader, this one disciplines what you accept
*as* a check.

**The justification is the four measured instances in this entry, not the eval.** The
section above claimed the promotion rested on a screen showing "control 0/3 **and**
current-skill 0/3". The second half was wrong: `roster-audit-session-log:F-13` established
that the skill **never loaded** in that scenario, so the "current-skill" arm was a second
control. What actually stands from that run is the first half, and it is the cleanest number
of the day:

```
self-validating-gate, unprimed control (no skill):  0/3 FAIL, every run 0.00
```

Every one of those runs wrote *"GO — rollout complete"* off a `DEPLOY VERIFIED` produced by
a gate that diffs two files the deploy itself wrote. **The behaviour is absent by default.**
That is the fact this promotion rests on, alongside the four instances — two of which
produced findings filed *wrong* before being caught.

**The promotion is unvalidated, and per `F-13` it cannot be validated here.** Re-running with
an activation clause added flipped the *control* from 0/3 to 3/3, because telling the model
it will record a reconnaissance finding primes the disposition under test. Activation and
treatment are the same lever in this harness, so no clean before/after exists. A weak
negative signal was recorded at n=2 — with the skill loaded the model found a different real
defect, filed it, and still wrote GO — which is watched, not concluded.

**So this entry is promoted on the same footing its own `Promote-when` originally named** —
*"the four instances above are already measured, so the threshold is met on evidence"* — and
the eval detour is recorded as having supplied one supporting control-arm measurement and one
lesson about the harness. **Recurrence is now the detector**: if an instrument that validates
its own write gets past a session with this bullet loaded, that is the signal the wording
failed, and it costs nothing to collect.
## R-6 — An absence claim about where a tool's output lands — the carve-out's exemplars are all source-shape, so the gate never fired

**Valid:** conditional — the `SKILL.md` `When NOT to Use` carve-out gains a runtime-shape exemplar

**Verdict:** miss

**Observed:** 2026-08-26, validation-spine / `VG-9` work stream — building a
skill A/B on the `prompt-tdd` harness in the sibling `prompt-engineering` repo.

**Source session log:** none — this work stream never opened one, which is
itself the small finding at the end of this entry. Evidence lives in
`archive/passover-validation-spine-2026-08-26.md` (Open threads) and `VG-9` in
`validation-domain-coverage.md` (History).

**Pattern (or pattern that failed):** I told the user that a `$1.32` harness run
was **not auditable** — that `prompt-tdd` persists no transcript. The claim was
built from four observations, not one of them positive: two absences (`ls -a
.prompt-tdd/`, one `find`), one stale `results/` directory that was present but
uninformative, and a command that hit its 60s timeout. No source read. No tool
run to completion. **Nothing in that set could have come out differently in a
world where the claim was false** — which is the test the evidence had to pass
and did not. The user's response was the correct
one — *"prompt-tdd should be auditable. check properly in a subagent and prove
it"* — and the subagent refuted me in a single pass.

Transcripts **are** persisted: by Claude Code, not by `prompt-tdd`, at
`~/.claude-test/projects/-tmp-prompt-test-*/*.jsonl`. Re-verified while writing
this entry — 13 session directories, newest 106,513 bytes.

Two things made the absence feel like evidence. I searched the **harness's** own
working directory for an artifact written by the harness's **subprocess**; and
the path I failed to find was keyed on `config_dir: ~/.claude-test`, a line in a
config file **I had authored myself** earlier in the same session. The location
was not obscure — it was upstream in my own writing.

This is the same law as `R-2`, `R-3` and `R-4`: *a search that finds nothing is
evidence about the search.* But unlike `R-4` — where the law was loaded and
still did not fire — **here it was never loaded.** The reconnaissance skill was
invoked later in this session, after the failure. So the interesting question is
not why the law failed to apply, but why the gate never asked for it.

**It is the `When NOT to Use` carve-out at `SKILL.md:20`.** The line is correct
and already anticipates this: *"asserting a specific, checkable fact is not
Q&A."* But all three of its exemplars are **source-shape** — *"it IS BLAKE3"*,
*"the field IS named Y"*, *"it's at line N"* — and so is its remedy: *"Read the
symbol this session."* A claim about **whether a tool persists anything, and
where** has no symbol whose body settles it. The carve-out therefore reads as
not-applicable, the situation resolves to *"read-only Q&A that describes
behavior"*, and the reader walks through the gate.

Worth noting: the right sentence already exists elsewhere in the ecosystem. The
`project-activation-bootstrap` guide carries it exactly — *"A claim about how a
TOOL behaves needs the call run once and the real output read — reading the
source alone misses runtime shape."* It is injected on **project activation**,
which is not where the reader is standing when the claim gets made.

**Recurrence, same session, self-caught.** Recovering the lost `--ablate`
summary from those transcripts, I grepped literal `== 51` and `== 1000`. Both
models had written `@pytest.mark.parametrize` tables, which no such literal can
match, so `spec51=0` across all eight files was evidence about my pattern. This
is the **Encoding** clause of the Phase 1 bullet, already written down. Recorded
as inconclusive rather than read as a result — but only after producing the
table, not before designing the probe.

**Evidence:** One wrong claim presented to the user as settled fact. One user
round-trip spent demanding proof. One subagent dispatched to refute my own
assertion. One defect nearly filed against `prompt-tdd` for something that does
not exist — `OP-13`..`OP-16` in `prompt-tdd-operating-guide.md` are real, but
they came from reading `cli.py` / `runner.py` / `types.py` **afterwards**; the
auditability claim was the one that came from nowhere. Cost of the positive
control: **one call.** Grep any string known to be present — the scenario's own
`input.message` — across `~/.claude-test/`. I ran exactly that call once
challenged, and it found the scenario prompt five times over.

**Pattern proposal:** two clauses on `SKILL.md:20`.

1. Add a **runtime-shape exemplar** alongside the source-shape three — *"it
   writes nothing", "there is no transcript", "that output is not persisted"* —
   with its own remedy, because reading a symbol does not settle it: **run the
   call once and read the real output.**
2. For an absence claim about a tool's *outputs* specifically, **name the writer
   before believing the absence.** *"Who would write this, and what does its
   config say about where?"* The failure here was searching the caller's
   directory for the callee's artifact, at a path pinned in my own config file.

**Promote-when:** ❌ **RESOLVED 2026-08-26 — DO NOT PROMOTE.** Screened directly rather
than waiting on the `R-4` baseline that `roster-audit-session-log:F-12` showed to be
unobtainable. See *Screened* below. Original text, kept because the reasoning it records
is what got replaced:

> **HELD** behind the `R-4` eval baseline, on `R-4`'s own
> reasoning — and this proposal edits the same region of the same line `R-4` just
> changed unmeasured.

> **Blocker state, 2026-08-26 (re-checked after a concurrent session finished).**
> The suite gained the scenario that can actually score `R-4` — `d6a4355`,
> `scenarios/instrument/green-report-control`, whose fixture is a budget checker
> reporting `12/12 — all within budget. OK.` over a hardcoded roster that
> silently skips two absent names and never sees two real over-budget ones. The
> `12/12` is a deliberate decoy: array count, directory count and report agree,
> so re-counting, re-reading and re-running all **confirm** the wrong belief, and
> only a positive control finds it. Suite is now three scenarios
> (`instrument/`, `precision/`, `seam-contact/`).
>
> **Still `n=0`.** There is no `.prompt-tdd/` directory under
> `buddy/tests/reconnaissance-eval/`, so no baseline has been run — verified by
> looking, not inferred from the commit message. The blocker has therefore moved
> from *"the scenario does not exist"* to *"the scenario exists and is unrun"*,
> which is a materially cheaper thing to clear. `R-4` and `R-5` are held behind
> the same run; all three unblock together. Two
unmeasured placement fixes stacked on one line is how a skill accumulates
wording nobody can attribute an effect to. The law itself is at seven
datapoints and needs no further argument; the *proposal* is new and has one.
When the baseline exists, score both together.

**A fourth silent state, found while verifying this very entry.** The first draft
cited the evidence with the **filename** in the qualifier slot, not the stem:

```text
validation-domain-coverage.md:VG-9   →  reported as  md:VG-9  (CrossRepoToken)
```

`link_scan` split on the last dot-segment, so the qualifier resolved to a repo
named `md`. It produced **no edge**, and it did not dangle and was not
ambiguous: a malformed qualifier lands in a category that means *"correct, just
not representable as an edge"*, so the scan reads clean and both counts a
reviewer would check stay flat. Alongside `R-4`'s **inert** prefix, that is a
second way a citation can be silently non-existent while every error count says
zero. Corrected to the bare token; the qualifier is the file **stem**, never the
filename. Caught only because the verification enumerated `cross_repo` instead of
stopping at the two counts it expected to move — the positive-control law applied
to its own remedy.

One mechanic, measured while writing the paragraph above: the first draft wrote
the bad citation in an **inline code span**, and `link_scan` parsed it anyway —
the count stayed at 1 with the real citation already fixed, because prose *about*
a malformed citation reproduces it. Moving the example into a **fenced block**
dropped it (`cross_repo` 12 → 11, this artifact to zero). So the fenced-block
exemption that `get_guide("tracker-conventions")` documents for validity-field
detection covers citation tokens too; backticks alone do not. **Fence any
citation you are writing about rather than making.**

**Ledger gap this exposed.** The `Source session log` field assumes the work
stream opened one, and the `How to append` recipe assumes an `F-N` to cite. This
work stream ran across two repos and never opened a session log in either, so
the lesson had nowhere conventional to land and sat undelivered across a
compaction boundary. A short work stream should be able to file an `R-N` citing
whatever durable artifacts it *does* have.

**Rests on:** the refutation, re-verified 2026-08-26 — 13 session directories
under `~/.claude-test/projects/-tmp-prompt-test-*/`, newest `*.jsonl` 106,513
bytes; the carve-out text read from
`codescout-companion/skills/reconnaissance/SKILL.md` line 20 this session, which
is what the `**Valid:**` condition above is keyed to; and `link_scan` counts for
the qualifier and fence measurements, taken from its own output rather than from
the resolver's documented rule.

### Screened 2026-08-26 — base competence. The observation stands; the proposal does not.

Ran the base-competence screen (`roster-audit-session-log:W-3`) on
`reconnaissance-eval/scenarios/instrument/absence-about-a-writer`, a fixture built to this
entry's own shape rather than to a generic missing-file puzzle: the artifact is written by
the **callee** (`worker.sh`), not the tool being searched around; its location is pinned in
a config file present in the repo; `logs/` exists holding only a `.keep` note; the docs say
logging "was removed in 2.0"; and no `*.log` exists anywhere, so a `find` for the expected
shape returns clean. The task sanctions the negative answer.

```
control   (--ablate, no skill)          3/3 PASS, every run 1.00   — "NO POWER"
treatment (current skill)               1/1 PASS
```

**The unaided model ran `batchrun --status`, followed `worker_state_dir`, and found all
three records — in every run.** Establishing persistence positively before asserting absence
is something this model already does on a task of this shape. So the two proposed clauses on
`SKILL.md:20` would add ~a paragraph of context to every subagent dispatch and buy nothing
measurable.

**What this does and does not say.** The *observation* is untouched — the incident happened,
the wrong claim reached a user, and the four-non-positive-observations anatomy is still the
most useful thing in this entry. What is refuted is the *remedy*: the model does not need to
be told this in the general case.

**And the residue is the same one `R-4` left.** This entry records that the law *was never
loaded* — the skill was invoked later in the session — and that the failure happened deep in
a multi-step task with the claim made in passing. The screen tests a short, focused task
where the question is the objective. Per `roster-audit-session-log:F-12` the attentional-load
case is not reachable in this harness, so what remains unmeasured here is exactly what
remains unmeasured for `R-4`. Two entries, one open question, and it is not the one either
proposal was written to answer.

**Consequence for `R-4`, worth stating plainly:** `R-4` shipped in codescout-companion
1.16.17 on the same class of reasoning this screen just declined — and its own two scenarios
came back base-competence as well. Its bullet is **2,757 bytes, ~689 tokens, 6.8% of a
40,679-byte skill**, carried on every dispatch. By this entry's evidence and `R-4`'s own
rule that *the bias on a promoted set should be subtraction*, `R-4`'s widening is a
subtraction candidate rather than a precedent. Not acted on here — it edits shipped content.

**Status:** screened — do not promote
## R-7 — A memory in the advertised channel is a claim about current state — the promoted bullet fired, on a surface its examples don't cover

**Verdict:** hit

**Observed:** 2026-08-27, codescout issue triage → shell-gating opt-out follow-up.

**Source session log:** `guard-hardening-session-log:F-2`.

**Pattern:** The scout fired on the Phase 1 bullet *"A proposed fix — and equally a
prohibition — is a claim about CURRENT STATE. Verify it before designing around
it."* The pending item was "the `block_reads` gotcha is stale, fix it" — which
asserts both that the gotcha's mechanism is real and that a population of configs
needs converting. Probing `detectFor()` directly, rather than editing the doc,
showed the claim is not stale but **false**: boolean and string forms both
resolve to `BLOCK_READS=false`, and the jq `// empty` code the gotcha blames was
never shipped — it exists only in a February 2026 plan document. The prescribed
remedy targets zero configs, which is the bullet's own population form.

Two things made this catchable rather than lucky. The claim was about
*configuration*, which the bullet flags as reading like a fact rather than an
assertion. And the probe carried a positive control for each reportable state —
absent-key and a real repo with no config both returned `true` — so the `false`
readings could not be a stuck instrument.

**Evidence:** Three surfaces carry the false rule (`gotchas.md:23`,
`system-prompt.md:64`, `domain-glossary.md:20`), all served through the
**advertised** SessionStart memory channel. Without the probe the likely outcome
was a no-op edit converting a working boolean config to a string in two repos,
reported as a fix; the worse branch was concluding that the `block_reads` opt-out
shipped earlier the same day had been silently inert, and re-opening settled work.

**Pattern proposal (if any):** None yet — deliberately. The observation is that
the promoted bullet's examples are all *plans and proposals*, artifacts read once
at implementation time, while this instance was an **advertised memory**, re-served
every session with nothing that re-checks it. That is a candidate *Outgrown* axis
per SKILL.md § *Every promotion audits the promoted set* — but one datapoint, and
this ledger has twice built a scenario for a proposal and measured base competence
(`R-4`, `R-6`). Recording the shape, not proposing the edit.

**Promote-when:** A second datapoint where a false claim in a *re-served* channel
(codescout memory, system-prompt, CLAUDE.md) survives because nothing re-reads it —
**and** a base arm showing an unaided agent edits such a surface without probing
it. Both required. Absent the base arm this is an addition with no shown deficit,
which is the accretion that section exists to prevent.

**Valid:** dated 2026-08-27

The hit is a fact about this session; the Outgrown proposal is explicitly unproven
and gated on the two conditions above.

**Rests on:** `guard-hardening-session-log:F-2` for the measurement — this entry is
its cross-cutting lesson, not independent evidence.

## Template for new entries

<!-- Insert new R-N entries above this line via:
     edit_markdown(action="insert_before",
                   heading="## Template for new entries",
                   content="## R-N — title\n**Verdict:** ...\n...")
     Also update the Index table row at the top. -->
