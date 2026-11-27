---
kind: entry
status: open
title: 'machine-linux is not a box: its 13 entries stay in the runtime ledger'
created: 2026-11-27
entry_kind: decision
log:
- '2026-11-27 open created codescout:8be1f019-5144-4ade-800f-60c84abd9d46'
not_a_box: machine-linux
status_since: 2026-11-27
topics:
- machine-linux
---

**What:** The topic `machine-linux` (13 open entries on 2026-11-27, past `candidate_min: 5`) does not become a box. The entries stay in `runtime/runtime`. `codescout box check` stops listing it as a candidate.

**Why it matters:** The candidate rule counts entries only. A box would be one more tracked folder under `docs/boxes/`, and these entries hold machine paths and profile names (8 of the 13 on 2026-11-27, measured by grep). Where machine facts belong, tracked or git-ignored, is not settled: commit 981ff9d moved the release rosters into the git-ignored `.env`, while these entries stay tracked. The operator chose on 2026-11-27 not to grow a box now.

**Next step:** Settle where machine facts live. If they go to git-ignored storage, move the entries there and leave a pointer in `CLAUDE.local.md`. Revisit this decision then.
