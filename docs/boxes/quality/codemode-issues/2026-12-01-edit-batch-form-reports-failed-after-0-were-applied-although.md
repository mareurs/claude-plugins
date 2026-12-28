---
kind: entry
status: fixed
title: edit() batch form reports 'failed after 0 were applied' although edit 1 was written
closed: 2026-12-28
created: 2026-12-01
entry_kind: bug
log:
- '2026-12-01 open created codescout:anonymous'
- '2026-12-28 open -> fixed codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: medium
status_since: 2026-12-28
---

**Summary:** edit() batch form reports 'failed after 0 were applied' although edit 1 was written.

**Symptom:** A batch `edit(path, [[a,b],[c,d]])` threw a failure naming 0 applied. The file already held the first edit. A retry then found the anchor gone.

**Evidence:** observed 2026-12-01 in a Code Mode script of a codescout session; the build was not recorded. Filed first as a friction in the codescout checkout (2026-12-01-code-mode-edit-batch-form-reports-failed-after-0-were).

**Resume:** Report the true applied count, or write nothing on a failed batch.

## Closed

Seen live on 2026-12-28 in a headless Code Mode script (build 2.1.358, codescout connected, one run each with the same prompt). Before d72f273f every fix below was dead: Claude Code had changed the id of a script's call and the redirect no longer knew it. After it: a batch of two edits returned `{ok: true, replacements: 2}` and both were in the file; a batch whose second anchor was missing failed with "the file is untouched", and it was.

- **SHA:** d72f273fa025c00c29860f7f2f298a70d37b7a02 (main)
- **patch-id:** dd4df8716207e9795f7270f046dff813d54005bb
- also 8d045b8c
