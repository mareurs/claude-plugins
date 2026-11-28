---
kind: entry
status: dropped
title: An absence claim about where a tool's output lands — the carve-out's exemplars are all source-shape, so the gate never fired
closed: 2026-09-01
created: 2026-08-26
entry_kind: friction
status_since: 2026-08-26
archived: 2026-11-28
---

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

**Index row:** | R-6 | 2026-08-26 | miss | "That tool persists nothing" asserted from four absences; the `When NOT to Use` carve-out's exemplars are all source-shape, so a runtime-behaviour claim walks the gate. 7th recurrence, but the law was never loaded. **SCREENED 2026-08-26: control 3/3 PASS — the behaviour is base competence, so the proposal is redundant. Do NOT promote.** The observation stands; the proposed clauses do not | no session log (see entry) — `archive/passover-validation-spine-2026-08-26.md` + `validation-domain-coverage.md` [[validation-domain-coverage:VG-9]] |
