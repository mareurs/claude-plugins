---
kind: entry
status: fixed-verified
title: 'hygiene migration: the skill''s own box new creates scripts/ and trackers check then blocks on it, but only the recon migration.md names that snag'
closed: 2026-11-29
created: 2026-11-28
entry_kind: friction
friction_kind: wrong-guidance
log:
- '2026-11-28 inbox created codescout:5fa0112c-e156-4190-8c8b-ba18b8de369b'
- '2026-11-29 inbox -> fixed-verified codescout:b0648a72-9282-472c-9882-4d5372f2e1bc'
severity: low
status_since: 2026-11-29
tool: codescout trackers check
---

**What happened (2026-11-28):** In report-poc I moved `docs/trackers/tracker-hygiene-log.md` into the box `hygiene` with the skill `tracker-hygiene`: `codescout box new <skill dir>/hygiene-box hygiene …` (it copied `scripts/check.py` and `scripts/tests/test_check.py` into `docs/boxes/codescout/hygiene/scripts/`), then the mapping draft of `references/migration.md` (`existing = true`, 44 sections `drop`). `apply` exited 0. `trackers check` exited 1 with two blocking items: `docs/boxes/codescout/hygiene/scripts/check.py is in the collection folder, and the plan writes no entry there.` and the same for `scripts/tests/test_check.py`.

**Cause:** The skill's own order creates the folder `scripts/` (step 3, `box new`), and `trackers check` blocks on any file in a collection folder that the plan does not write. So every migration that follows the skill's order ends with a red `check`.

**Why it is a friction:** `skills/reconnaissance/references/migration.md` line 42 names this item: "`trackers check` blocks on a `scripts/` folder of an existing collection … Show the item to the user; the box itself is sound". `skills/tracker-hygiene/references/migration.md` does not. Its own step 3 even says "copy `<skill dir>/hygiene-box/scripts/` into it", so the item is certain, and its Known snags do not list it. The migrating-trackers loop (Step 6) says every case except `clean` stops and the user decides, so the agent must stop at a result that the skill itself causes.

**What I did:** I showed the two items on the review screen, said that the verb comes from the template and is committed, and asked the user. The user approved the commit with `check` red. Afterwards `codescout box hygiene check` printed `no findings`.

**Worth keeping:** Copy the line of the recon `migration.md` into the hygiene one. Better: make `trackers check` skip the folder `scripts/` of a collection, because every template box that has a verb has one. Verified: the blocking text above; `check` exit 1; `codescout box hygiene check` clean.

## Closed

Fixed in the binary by codescout d17625de5 (trackers check skips a box scripts/ folder); verified on codescout 0.15.0: apply, then check, is clean with the committed scripts/. The hygiene and reconnaissance migration parts carry one conditional line for an older binary (0c0ef35f; first worded as an unconditional snag in 473f4676, which was wrong for the current binary).
