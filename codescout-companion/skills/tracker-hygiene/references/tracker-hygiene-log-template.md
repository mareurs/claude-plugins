# Tracker hygiene — templates for the hygiene box

The body of a `sweep` entry (`codescout box hygiene add --kind sweep`) and the detector trust table a first sweep starts from.

## Detector trust table (default)

Batch-approval graduation is per detector, earned from this table. A detector enters `batch` after **two consecutive advancing sweeps**: a sweep advances only if the detector fired and every finding was approved (zero rejects, zero defers). Any reject resets to `individual`; a no-finding or deferred sweep is neutral (streak unchanged). Copy the table into every sweep entry, with the updated values.

| Detector | Mode | Consecutive zero-reject sweeps | Last reject (sweep, reason) |
|----------|------|-------------------------------|------------------------------|
| D1 index-drift | individual | 0 | — |
| D2 terminal-not-archived (moves out of the archive) | individual | 0 | — |
| D3 stale-active | archive batch | — | — |
| D4 frontmatter-catalog-mismatch | individual | 0 | — |
| D5 canonical-conflict | individual | 0 | — |
| D7 entry-defect | individual | 0 | — |
| D8 bug-file discipline | archive batch | — | — |
| D10 session-log-decay | archive batch | — | — |
| D11 promotion-pointer drift | individual | 0 | — |
| D12 oversized-tracker | individual | 0 | — |
| D13 memory-drift | individual | 0 | — |
| D14 instruction-surface drift | individual | — | — |
| D15 layout-note | individual | 0 | — |
| D16 stale-collection | individual | 0 | — |

D3, D8, D10 and the D2 moves into the archive form the archive batch from the first sweep, outside graduation. A D10 distill the operator picks runs its own gates, one per step. D14 always uses one decision per finding.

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
| D7 entry-defect | 0 | 0 | 0 | 0 |
| D8 bug-file discipline | 0 | 0 | 0 | 0 |
| D10 session-log-decay | 0 | 0 | 0 | 0 |
| D11 promotion-pointer drift | 0 | 0 | 0 | 0 |
| D12 oversized-tracker | 0 | 0 | 0 | 0 |
| D13 memory-drift | 0 | 0 | 0 | 0 |
| D14 instruction-surface drift | 0 | 0 | 0 | 0 |
| D15 layout-note | 0 | 0 | 0 | 0 |
| D16 stale-collection | 0 | 0 | 0 | 0 |

**Archive batch** (D2, D3, D8, D10; decision `archive`, `reject: <reason>`, `defer` or `distill`; open entries filed: the bug keys or files, or `none`):

| path | reason | decision | open entries filed |
|------|--------|----------|--------------------|
| docs/trackers/<name>.md | idle-no-reader | archive | <owner repository>:<box key or issue path> (from <TOKEN>) |

**Promotions (D11):** <active entries; how many of them read; how many carry `Promoted-to:`; how many claim a promotion in prose; how many do not hold>

**Memory (D13):** <topics checked; stale / dead-reference / idle-research counts; the fixes applied>

**Instructions (D14):** <surfaces and channels checked; unavailable evidence; findings and decisions>

**Boxes:** <one line per `codescout box <address> check`: no findings, or its findings as printed>

**Rejects (verbatim reasons — the training signal):**
- <detector>: "<finding one-line>" → rejected: <reason>

**Notes about the skill:** <the keys filed in the skill's repository, or none>

**Fixes applied:** "this commit" (a sweep entry can't cite its own commit's SHA); use the project's citation format for any *external* SHA.

**Detector trust table after this sweep:** <the full table, with the updated rows>

**Next sweep due:** YYYY-MM-DD (the `next_sweep_due` field of this entry)
```
