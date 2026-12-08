# Tracker hygiene — templates for the hygiene box

Templates for `codescout box hygiene add`, the box of the `codescout-companion:tracker-hygiene` skill. Sync mature `meta` proposals back into `SKILL.md` (§ How to sync).

## Box readme

The readme comes from the template `hygiene-box` (`codescout box new <skill dir>/hygiene-box codescout/hygiene …`). Its body says: a `sweep` is filed with `--status done`; its body ends with the detector trust table; its field `next_sweep_due` is the sweep date plus 30 days, as `YYYY-MM-DD`; the newest `sweep` entry is the state of the project; a `meta` entry is an observation about the skill and starts with `**Verdict:**`. `codescout box hygiene check` reports a `sweep` or a `meta` that breaks one of these.

## Detector trust table (default)

Batch-approval graduation is per detector, earned from this table. A detector enters `batch` after **two consecutive advancing sweeps**: a sweep advances only if the detector fired and every finding was approved (zero rejects, zero defers). Any reject resets to `individual`; a no-finding or deferred sweep is neutral (streak unchanged). Copy the table into every sweep entry, with the updated values.

| Detector | Mode | Consecutive zero-reject sweeps | Last reject (sweep, reason) |
|----------|------|-------------------------------|------------------------------|
| D1 index-drift | individual | 0 | — |
| D2 terminal-not-archived | individual | 0 | — |
| D3 stale-active | archive batch | — | — |
| D4 frontmatter-catalog-mismatch | individual | 0 | — |
| D5 canonical-conflict | individual | 0 | — |
| D8 bug-file discipline | archive batch | — | — |
| D9 augmentation-stale | individual | 0 | — |
| D10 session-log-decay | archive batch | — | — |
| D11 promotion-pointer drift | individual | 0 | — |
| D12 oversized-tracker | individual | 0 | — |
| D13 memory-drift | individual | 0 | — |
| D14 instruction-surface drift | individual | — | — |

D3, D8 and D10 form the archive batch from the first sweep, outside graduation. A D10 distill the operator picks runs its own gates, one per step. D14 always uses one decision per finding.

## Verdict vocabulary of a `meta` entry

| Verdict | Meaning |
|---------|---------|
| `hit` | Detector caught real drift; human approved the fix. |
| `miss` | Drift found manually that no detector flagged. The most important kind — drives new detectors. |
| `false-positive-pattern` | Recurring reject reason for one detector — carries a tuning proposal. |
| `proposal` | Concrete SKILL.md change derived from the above. |
| `promoted` | Proposal landed in SKILL.md. Pin the commit SHA + skill version. |
| `wontfix` | Considered, declined — costlier than the drift it would prevent. Pin the rationale. |

## How to sync

When a `meta` proposal is confirmed across **2+ sweeps** (same shape, in this project or in a sibling project's box), sync it into the skill:

1. PR against `codescout-companion/skills/tracker-hygiene/SKILL.md`, citing the entry keys and their sweep entries.
2. On merge, end the `meta` entry with `promoted` and the line `**Promoted to:** <commit SHA>, plugin version <X.Y.Z>`.

Manual flow — no automated cross-project aggregation. The skill is the canonical destination; per-project boxes are the substrate.

## Sweep entry template

```markdown
**Scope:** docs/trackers/, docs/issues/, memory topics, instruction surfaces | **Files inventoried:** N | **Convention sources:** <index file, conventions doc, or "none — thin sweep">

| Detector | Findings | Approved | Rejected | Deferred |
|----------|----------|----------|----------|----------|
| D1 index-drift | 0 | 0 | 0 | 0 |
| D2 terminal-not-archived | 0 | 0 | 0 | 0 |
| D3 stale-active | 0 | 0 | 0 | 0 |
| D4 frontmatter-catalog-mismatch | 0 | 0 | 0 | 0 |
| D5 canonical-conflict | 0 | 0 | 0 | 0 |
| D8 bug-file discipline | 0 | 0 | 0 | 0 |
| D9 augmentation-stale | 0 | 0 | 0 | 0 |
| D10 session-log-decay | 0 | 0 | 0 | 0 |
| D11 promotion-pointer drift | 0 | 0 | 0 | 0 |
| D12 oversized-tracker | 0 | 0 | 0 | 0 |
| D13 memory-drift | 0 | 0 | 0 | 0 |
| D14 instruction-surface drift | 0 | 0 | 0 | 0 |

**D9:** <its counts in the table, or `D9: not run (no list_stale)` when the binary's `doc` tool lacks that action>

**Archive batch** (D3, D8, D10; decision `archive`, `reject: <reason>`, `defer` or `distill`; open entries filed: the bug keys or files, or `none`):

| path | reason | decision | open entries filed |
|------|--------|----------|--------------------|
| docs/trackers/<name>.md | idle-no-reader | archive | <owner repository>:<box key or issue path> (from <TOKEN>) |

**Memory (D13):** <topics checked; stale / dead-reference / idle-research counts; the fixes applied>

**Instructions (D14):** <surfaces and channels checked; unavailable evidence; findings and decisions>

**Boxes:** <one line per `codescout box <key> check`: no findings, or its findings as printed>

**Rejects (verbatim reasons — the training signal):**
- <detector>: "<finding one-line>" → rejected: <reason>

**Fixes applied:** "this commit" (a sweep entry can't cite its own commit's SHA); use the project's citation format for any *external* SHA.

**Detector trust table after this sweep:** <the full table, with the updated rows>

**Next sweep due:** YYYY-MM-DD (the `next_sweep_due` field of this entry)
```

## Meta entry template

```markdown
**Verdict:** hit | miss | false-positive-pattern | proposal | promoted | wontfix

**Sweep:** YYYY-MM-DD (this box) — or cite a sibling project's box.

**Observation:** <what the detector did / didn't do, and the human verdict>.

**Proposal (if any):** <the SKILL.md or detector change>.

**Promote-when:** <criterion — default: same shape confirmed across 2+ sweeps>.
```
