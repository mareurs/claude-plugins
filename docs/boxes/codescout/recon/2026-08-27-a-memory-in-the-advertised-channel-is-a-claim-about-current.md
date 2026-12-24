---
kind: entry
status: done
title: A memory in the advertised channel is a claim about current state — the promoted bullet fired, on a surface its examples don't cover
closed: 2026-12-24
created: 2026-08-27
entry_kind: friction
log:
- '2026-12-24 open -> done codescout:f89fb351-d513-4860-a36f-08913d1233cd'
status_since: 2026-12-24
---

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

**Index row:** | R-7 | 2026-08-27 | hit | A memory in the *advertised* channel is a claim about current state — the promoted "a fix asserts a population" bullet fired, on a surface its examples (plans, proposals) don't cover. Boolean `block_reads` gotcha measured **false**, not stale; prescribed remedy targets zero configs. Outgrown-axis candidate recorded, **not** proposed — 1 datapoint, no base arm | `guard-hardening-session-log:F-2` |

## Closed

The false rule about block_reads was corrected in the memories.

Evidence: .codescout/memories/gotchas.md:24; .codescout/memories/domain-glossary.md:20
