---
kind: entry
status: inbox
title: 'migrating-trackers: the cutover step is copied by value into four owning-skill migration parts, so one codescout removal needs edits in eight files that no single grep target names'
created: 2026-12-06
entry_kind: friction
friction_kind: discoverability
log:
- '2026-12-06 inbox created codescout:81b55c99-6853-481f-a071-f246045f293e'
session: 81b55c99-6853-481f-a071-f246045f293e
severity: low
status_since: 2026-12-06
tool: migrating-trackers
---

**What happened (2026-12-06):** the task named five files. The same text sat in reconnaissance, tracker-hygiene and codescout-pika `references/migration.md` (an item 5 'Cutover' plus an 'After cutover export' snag each) and in the hamsa part. Only the final repo grep found them. Commit 5bb31e29 edited eight files, the test script and the scenario file among them.

**Why it is a friction:** each part points to 'Step 0.4 of migrating-trackers' by number, so a step deleted there leaves four dangling pointers with no test that fails. The test checked only SKILL.md and recovery.md.

**Worth keeping:** a test that greps every `references/migration.md` for `Step 0\.[0-9]` and checks that the step exists in SKILL.md. Related: bug 2026-12-02 'tracker-hygiene reads no instruction surface' (rules duplicated across surfaces).
