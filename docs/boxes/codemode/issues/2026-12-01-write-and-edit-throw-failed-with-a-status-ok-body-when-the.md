---
kind: entry
status: landed
title: write() and edit() throw "failed" with a status ok body when the redirect hook ran the write
created: 2026-12-01
entry_kind: bug
log:
- '2026-12-01 landed created codescout:anonymous'
severity: medium
status_since: 2026-12-01
---

**Summary:** write() and edit() throw "failed" with a status ok body when the redirect hook ran the write.

**Symptom:** In a Code Mode script, `write(path, content)` and the batch form of `edit()` throw although the file was written. The error text is "[codescout-redirect] codescout create_file(...) failed: {\"status\": \"ok\", \"wrote_to\": ...}", so the failure message holds a success answer. For `edit()` the error says "failed after 0 were applied" while edit 1 was on disk. A script that retries then finds its anchor gone.

**Evidence:** observed 2026-12-01 in a Code Mode script of a codescout session; the build was not recorded. Filed first as a friction in the codescout checkout (2026-12-01-code-mode-write-and-edit-throw-failed-with-a-status-ok-body).

**Root cause:** `codescout-companion/hooks/register.ts`: the Write and Edit redirect tested the whole text of the reply with `/pending_ack|"error"/`. A block that codescout adds after its reply made a completed write read as a refusal. Read from the code; the exact block that matched was not observed.

**Fix:** claude-plugins `8d045b8c` (main): `refused()` reads the first block only.

**Tests added:** `codescout-companion/tests/companion-mod.test.ts`, "a later block that holds \"error\" or pending_ack does not turn a success into a refusal".

**Resume:** after the mod reloads, repeat a `write()` in a script; then `close … fixed` with the provenance. The batch `edit()` entry may share the cause: not checked.

## Fix provenance

- **SHA:** 8d045b8c (main)
- **patch-id:** 0c48f59095ad65ea4cdc9d3ad26d58f2a1116e96
