---
kind: entry
status: fixed
title: Buddy can enter a migration or history write after locking a replaced file
closed: 2026-12-11
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-11
---

**Summary:** A process could acquire a lock on an obsolete open file after its path was replaced. A second process holding the replacement lock no longer serialized it.

**Symptom:** A history append completed while the current history lock was still held. The nonblocking migration lock yielded true while the replacement was held.

**Reproduction:** At baseline `98be516eb779476fbe4cd3d2a90059b1207f5697`, run `cd buddy && python3 -m pytest -q tests/test_migrate_global.py -k 'waiting_on_a_replaced_lock or rejects_replaced_lock'` with the regression tests from the fixing commit.

**Root cause:** `_advisory_lock` trusted an acquired descriptor without checking that the lock path still named its file.

**Evidence:** Both targeted tests failed before the fix. The final focused run passed five lock and append cases.

**Fix:** Compare the identity of the locked descriptor with the current path immediately after acquisition. Close a superseded descriptor and retry. Nonblocking callers still receive a busy result when the current lock is held.

**Tests added:** `buddy/tests/test_migrate_global.py:1067` exercises real POSIX locks for a waiting history writer and a nonblocking migration caller. Buddy passed 750 tests and OpenCode passed 216 checks.

**Resume:** Fixed in the checkout.

## Fix provenance

- **SHA:** 681207199ab3af6be5c625c4dedc7d01fb38da8b (main)
- **patch-id:** 0ca01b204684ca23e743d19163c121e96347fcde
