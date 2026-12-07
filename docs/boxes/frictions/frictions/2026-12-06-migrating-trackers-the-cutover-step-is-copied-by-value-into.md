---
kind: entry
status: fixed-verified
title: 'migrating-trackers: the cutover step is copied by value into four owning-skill migration parts, so one codescout removal needs edits in eight files that no single grep target names'
closed: 2026-12-07
created: 2026-12-06
entry_kind: friction
friction_kind: discoverability
log:
- '2026-12-06 inbox created codescout:81b55c99-6853-481f-a071-f246045f293e'
- '2026-12-07 inbox -> fixed-verified codescout:474b43ce-7478-43f2-8127-fb23aca94d2d'
session: 81b55c99-6853-481f-a071-f246045f293e
severity: low
status_since: 2026-12-07
tool: migrating-trackers
---

**What happened (2026-12-06):** the task named five files. The same text sat in reconnaissance, tracker-hygiene and codescout-pika `references/migration.md` (an item 5 'Cutover' plus an 'After cutover export' snag each) and in the hamsa part. Only the final repo grep found them. Commit 5bb31e29 edited eight files, the test script and the scenario file among them.

**Why it is a friction:** each part points to 'Step 0.4 of migrating-trackers' by number, so a step deleted there leaves four dangling pointers with no test that fails. The test checked only SKILL.md and recovery.md.

**Worth keeping:** a test that greps every `references/migration.md` for `Step 0\.[0-9]` and checks that the step exists in SKILL.md. Related: bug 2026-12-02 'tracker-hygiene reads no instruction surface' (rules duplicated across surfaces).

## Closed

Fixed in 7c2752b9, for the dangling pointer: the test lets a references/migration.md point only at Step 0.5 and Step 2, and checks that both keep their meaning.
Re-measured 2026-12-07: a planted "Step 0.4" pointer in the reconnaissance part fails the test (213 passed, 1 failed).
Not changed: the parts still copy step text by value.
