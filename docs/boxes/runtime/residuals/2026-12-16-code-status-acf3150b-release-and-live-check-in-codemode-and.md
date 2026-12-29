---
kind: entry
status: done
title: 'code-status acf3150b: release and live check in codemode and sdd not done'
closed: 2026-12-29
created: 2026-12-16
entry_kind: residual
log:
- '2026-12-16 open created codescout:cebf5401-8975-42c1-bc0e-814375671972'
- '2026-12-29 open -> done codescout:f0c65e78-2121-4078-ae91-2c891d4c5fc0'
status_since: 2026-12-29
---

**Promoted from:** scratch box of session 93de7225-b702-4933-9a84-469870b3b1e9, entry 2026-12-16-code-status-acf3150b-release-and-live-check-in-codemode-and (moved by the root view of session cebf5401-8975-42c1-bc0e-814375671972)

## Now

Released: code-status 0.3.7 is in all six profiles (2026-12-27). Codemode is confirmed: it has no `statusLine` command, and its `statusline-usage-cache.json` was written on 2026-12-27 11:46 with the 5h and 7d windows, so the mod fetched it in a live session. Open: sdd. Its cache is from 2026-09-07 although a session ran there on 2026-12-27 10:01; it is not known if that session was interactive. Next: open an interactive sdd session for a minute and see if the cache is written.

## Closed

An interactive session of the sdd profile was opened on 2026-12-29: Claude Code says "Not logged in · run /login". Without a login there is no usage to fetch, so the cache stays old and the row rightly shows no 5h and 7d. Nothing is wrong in the mod; codemode, which is logged in, was confirmed on 2026-12-27.
