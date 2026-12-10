---
kind: entry
status: open
title: edit() batch form reports 'failed after 0 were applied' although edit 1 was written
created: 2026-12-01
entry_kind: bug
log:
- '2026-12-01 open created codescout:anonymous'
severity: medium
status_since: 2026-12-01
---

**Summary:** edit() batch form reports 'failed after 0 were applied' although edit 1 was written.

**Symptom:** A batch `edit(path, [[a,b],[c,d]])` threw a failure naming 0 applied. The file already held the first edit. A retry then found the anchor gone.

**Evidence:** observed 2026-12-01 in a Code Mode script of a codescout session; the build was not recorded. Filed first as a friction in the codescout checkout (2026-12-01-code-mode-edit-batch-form-reports-failed-after-0-were).

**Resume:** Report the true applied count, or write nothing on a failed batch.
