---
kind: entry
status: promoted
title: An instrument that validates its own write is not a check — four found in one session
closed: 2026-12-12
created: 2026-08-26
entry_kind: friction
log:
- '2026-12-12 open -> promoted codescout:6a1812b9-9030-4cc7-b643-d3635ab5af6c'
status_since: 2026-12-12
---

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

**Index row:** | R-5 | 2026-08-26 | promoted | A check that reads where the writer wrote, or is computed from what it judges, cannot fail — four instruments in one session. **PROMOTED 2026-08-26 on evidence**, shipped in the Phase 1 bullet adjacent to the positive-control law. The unprimed control measured 0/3 — the behaviour is absent by default — but per `roster-audit-session-log:F-13` the harness cannot validate the promotion itself | `roster-audit-session-log:F-6` `roster-audit-session-log:F-7` `roster-audit-session-log:F-8` `roster-audit-session-log:W-2` |

## Closed

**Promoted to:** codescout-companion/skills/reconnaissance/references/seam-classes.md line 20 (the bullet "A check that reads where the writer wrote ... cannot fail", which cites R-5). Its Verdict was promoted since 2026-08-26 and the status had stayed open; checked on 2026-12-12 that the bullet is in the file.
