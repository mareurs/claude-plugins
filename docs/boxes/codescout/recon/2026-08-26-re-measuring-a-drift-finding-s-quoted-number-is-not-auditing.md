---
kind: entry
status: done
title: Re-measuring a drift finding's quoted number is not auditing it
closed: 2026-12-24
created: 2026-08-26
entry_kind: friction
log:
- '2026-12-24 open -> done codescout:f89fb351-d513-4860-a36f-08913d1233cd'
status_since: 2026-12-24
---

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

**Index row:** | R-3 | 2026-08-26 | hit | A filed drift finding is a claim about current state — scout the claim the number supports and the tracker's live state, not the quoted number | `roster-audit-session-log:F-1` `roster-audit-session-log:F-2` `roster-audit-session-log:W-1` |

## Closed

Learned: a filed finding is a hypothesis; check the claim that its number supports.

Evidence: codescout-companion/skills/reconnaissance/references/seam-classes.md:11
