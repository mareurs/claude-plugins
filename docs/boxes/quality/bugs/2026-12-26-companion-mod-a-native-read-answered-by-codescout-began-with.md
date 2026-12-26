---
kind: entry
status: fixed
title: 'companion mod: a native Read answered by codescout began with an empty line, so every line number was one too high'
closed: 2026-12-26
created: 2026-12-26
entry_kind: bug
log:
- '2026-12-26 open created codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
- '2026-12-26 open -> fixed codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
severity: high
status_since: 2026-12-26
---

**Summary:** the redirect of a native `Read` (`codescout-companion/hooks/register.ts`) cut `N lines\n` off codescout's reply. The reply is `N lines\n\n<text>`, so the text began with an empty line. On a range, `totalLines` took N, which counts the lines of the range, not of the file.

**Symptom:** for a file of `one, two, …` the model read `1 <empty>, 2 one, 3 two`. A line number taken from it is one too high. A range read (`offset`, `limit`) had the right numbers.

**Reproduction:** `claude -p` with the companion loaded, "Use the tool Read on lines.txt", and the tool result in the stream. Before: `1\t\n2\tone\n3\ttwo`. After: `1\tone\n2\ttwo`, the same as native Read.

**Root cause:** the mod's tests answered `mcp.call` with invented replies (`1 lines\nx`), and the pattern was written to fit them.

**Fix:** `hooks/core/read-reply.mjs` takes the file out of each form of the reply; the lines are counted as native Read counts them. What codescout says about the reply (`showing 200 of 300`, `Next: read_file(...)`) goes to the agent beside the file, not into it. `totalLines` is the length of the file where the reply tells it; a range that was not cut does not, and there it is the last line of the range.

**Tests added:** `companion-mod.test.ts`: the redirect's record equals the native record of the same file, both recorded from one session (`scripts/record-hook-payloads.py`). `hooks/core/read-reply.test.mjs`: each form of the reply, recorded.

**More of the same lines of code (2026-12-27):**

- An empty file was shown as the text `0 lines`. It now has no text, and Claude Code says that the file is empty.
- A range past the end was shown as a file that holds codescout's error record. On a refusal the native Read now answers, and where the guard blocks it, the reason is codescout's.
- A file of more than 200 lines began with the note `showing 200 of 300` and an empty line, so its numbers were two too high. An independent review found this one: the first fix made it three, and its test had an invented reply again.
- An `offset` without a `limit` gave 50 lines, and the record said that the file ends there. codescout documents that window; the redirect now asks for 2000 lines, as the native Read gives, and the reply then names the way to the rest.

## Closed

Fixed in 97901953, 29b2aeac and c4727474, merged locally as 9294c8f8. Checked in real headless sessions: the line numbers, an empty file, a range past the end, a file of 300 lines, an offset alone in a file of 3000 lines. The installed plugin caches get it with the next release.
