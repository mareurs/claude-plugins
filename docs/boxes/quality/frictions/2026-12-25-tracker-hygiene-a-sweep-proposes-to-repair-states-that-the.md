---
kind: entry
status: inbox
title: 'tracker-hygiene: a sweep proposes to repair states that the repository keeps on purpose'
created: 2026-12-25
entry_kind: friction
log:
- '2026-12-25 inbox created codescout:f89fb351-d513-4860-a36f-08913d1233cd'
severity: med
status_since: 2026-12-25
---

**Observed twice in codescout:** on 2026-09-11 three of four populations that the doctor reported were deliberate, each pinned in another place: a report-only check, a test named after the state, an open bug that lists the false alarm (`codescout:2026-09-11-false-positive-pattern-three-of-four-candidate-cleanup`). On 2026-10-30 D2 proposed to archive a tracker that its index row keeps on purpose (`codescout:2026-10-30-miss-d2-cannot-see-the-intent-a-taxonomy-row-records-and`).

**Cost:** operator rejects, and reject streaks that reset the trust of a detector that was right about the fact.

**Now:** only D15 has a rule for a finding that was rejected before.

**Proposed change:** before a finding is shown, look for its reason once: the index row of the file, and `git grep` of the check's name in tests, scripts and hooks. A hit goes on the evidence line of the finding. Needs an eval case before the text grows.
