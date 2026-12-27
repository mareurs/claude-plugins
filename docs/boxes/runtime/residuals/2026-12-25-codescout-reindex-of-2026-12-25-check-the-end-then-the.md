---
kind: entry
status: done
title: 'Codescout reindex of 2026-12-25: check the end, then the meaning search, then the bug'
closed: 2026-12-27
created: 2026-12-25
entry_kind: residual
log:
- '2026-12-25 open created codescout:43a23936-25e7-4fd2-b484-f11544bf98da'
- '2026-12-27 open -> done codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-27
---

The reindex of the codescout checkout runs by itself as the user unit `reindex-codescout-c659.scope` (log `~/.cache/reindex-codescout-20261225.log`), started 13:16 on 2026-12-25 at 31872 of 60619 chunks, end expected about 13:50. When it has ended: run `codescout box find --meaning "<paraphrase>"` in the codescout checkout, read the coverage line, and add the result to the bug `2026-12-24-box-find-meaning-ranks-nothing-in-three-repositories-the` of codescout. The bug stays open after that: nothing embeds new chunks by itself. If the unit was stopped, run the same reindex again; it goes on from the chunks already done. Delete the log.

**Promoted from:** scratch box of session c659121b-e67e-423d-8549-9ff0ae95ca91, entry 2026-12-25-codescout-reindex-of-2026-12-25-check-the-end-then-the (moved by the root view of session 43a23936-25e7-4fd2-b484-f11544bf98da)

## Closed

Checked 2026-12-27: the reindex ended on 2026-12-25 13:55 with no error (25,773 embedded, 31,872 up to date), `codescout box find --meaning` ranks entries in the codescout checkout, and the bug it served is closed there as fixed.
