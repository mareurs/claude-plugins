---
kind: entry
status: blocked
title: 'Sweep of 2027-01-24: check the tracker-hygiene text of 2026-12-28 in a real sweep'
created: 2026-12-28
entry_kind: residual
log:
- '2026-12-28 blocked created codescout:943dc9ff-948c-463a-98de-8b5947a7b15b'
revisit_by: 2027-01-24
status_since: 2026-12-28
---

**What is open:** the text and the inventory changed in merge f2e996c2. They are measured by eval cases without tools and by the script on real repositories; no full sweep has run on them.

**Done when:** the sweep due 2027-01-24 is filed and answers three points: did the reason lookup of Phase 4 stay at one index read and one `git grep`; were the trackers that the new idle clock proposes approved or rejected (on 2026-12-28 this repository had 3: `effort-steering-research-2026-10-06`, `harness-identification-session-log`, `passover-harness-neutral-session-identity-2026-10-10`); does the entry hold the D11 counts. A reject for "still in use" reopens `quality/frictions/2026-12-25-tracker-hygiene-the-idle-clock-is-the-last-commit-and-bulk`.

**Archive candidates, read in full on 2026-12-28. The operator approved the first two that day, with the open entries on the screen; the sweep judges only the two that stay.**

- `harness-identification-session-log`: archived. Its four `open` entries are stale. F-1: a remark on the scope of the issue, which is closed `mitigated`. F-2: `AGENTS.md` is a 335-byte pointer now. F-3: `scripts/gen-local-instructions.sh` exists, with a test. F-4: OpenCode is not installed on this machine and its links are gone.
- `passover-harness-neutral-session-identity-2026-10-10`: archived. Its bug is `fixed`, and what stayed open moved to this collection (`2026-11-24-stock-codex-adapter-release-and-install-in-the-six-real` is still open). The spec of 2026-10-13 cites its stem, so the file keeps its name.
- `effort-steering-research-2026-10-06`: keep. ES-14 of `effort-steering-second-phase` is open and rests on it.
- In codescout, `resume-context-injection-remaining-work`: keep. 12 of its 21 rows are open, nine of them decisions of the operator.

**What stops it:** the date.
