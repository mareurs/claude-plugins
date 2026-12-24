---
kind: entry
status: fixed
title: 'test-session-start-payload.sh fails when TMPDIR is a long path: 2913 B against a budget of 2900'
closed: 2026-12-24
created: 2026-12-24
entry_kind: bug
log:
- '2026-12-24 open created codescout:aec19e33-e2e1-4e25-8ae3-886f5f6c76cb'
- '2026-12-24 open -> fixed codescout:f89fb351-d513-4860-a36f-08913d1233cd'
severity: low
status_since: 2026-12-24
---

**Symptom (2026-12-24, main 19b44e24):** `TMPDIR=~/.cache/ov bash tests/test-session-start-payload.sh` fails the case "memories box (>6 nested collections + topics + scratch)" with 2913 B; with `TMPDIR=/tmp` all 10 pass.

**Seen again (2026-12-24, 0db787a9, default TMPDIR, clean worktree):** the case "memories box" gives 2927 B against 2900, so a long TMPDIR is not needed.

**Root cause (measured):** `19b44e24` fitted the text to the budget with almost no room. `bde50736` then lengthened the Markdown rule of `session-start.mjs` by 32 characters, which took the memories case over 2900. Apart from that, the test counted characters and included the TMPDIR path of its fixture, so the result depended on the machine.

**Fix:** three shorter phrases in `codescout-companion/hooks/session-start.mjs`; the budget stays 2900 B. The largest measured case is 2880 B, so 20 B are left for the next change of the text.

**Tests added:** `payload_size` in `tests/test-session-start-payload.sh` counts bytes, with the fixture path replaced by one of 41 B. With `TMPDIR=/tmp`, `TMPDIR=$HOME/.cache` and `LC_ALL=C` the sizes are the same and 10 of 10 pass; before the text was cut, the case failed in all of them with 2968 B.

## Fix provenance

- **SHA:** 7befb37d1eb373dc8e32434fbf1e040fa6eca94c (main)
- **patch-id:** 6dc307d4a28ed2701dc5698938bcc60bff52cc1b

## Closed

The payload fits the budget again, and the test no longer depends on TMPDIR or the locale.
