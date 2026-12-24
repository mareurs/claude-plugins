---
kind: entry
status: open
title: 'test-session-start-payload.sh fails when TMPDIR is a long path: 2913 B against a budget of 2900'
created: 2026-12-24
entry_kind: bug
log:
- '2026-12-24 open created codescout:aec19e33-e2e1-4e25-8ae3-886f5f6c76cb'
severity: low
status_since: 2026-12-24
---

**Symptom (2026-12-24, main 19b44e24):** `TMPDIR=~/.cache/ov bash tests/test-session-start-payload.sh` fails the case "memories box (>6 nested collections + topics + scratch)" with 2913 B; with `TMPDIR=/tmp` all 10 pass.

**Seen again (2026-12-24, 0db787a9, default TMPDIR, clean worktree):** the case "memories box" gives 2927 B against 2900, so a long TMPDIR is not needed.

**Cause, by the two runs only:** the payload holds the path of the fixture, and the budget leaves less than 13 bytes of room. A project with a longer path gets the same payload size in real use.

**Possible fix (not tried):** measure the payload with the fixture path replaced by a fixed one, or shorten the text.
