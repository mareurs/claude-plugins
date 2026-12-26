---
kind: entry
status: open
title: 'companion mod: a native Read answered by codescout began with an empty line, so every line number was one too high'
created: 2026-12-26
entry_kind: bug
log:
- '2026-12-26 open created codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
severity: high
status_since: 2026-12-26
---

**Summary:** the redirect of a native `Read` (`codescout-companion/hooks/register.ts`) cut `N lines\n` off codescout's reply. The reply is `N lines\n\n<text>`, so the text began with an empty line. On a range, `totalLines` took N, which counts the lines of the range, not of the file.

**Symptom:** for a file of `one, two, …` the model read `1 <empty>, 2 one, 3 two`. A line number taken from it is one too high. A range read (`offset`, `limit`) had the right numbers.

**Reproduction:** `claude -p` with the companion loaded, "Use the tool Read on lines.txt", and the tool result in the stream. Before: `1\t\n2\tone\n3\ttwo`. After: `1\tone\n2\ttwo`, the same as native Read.

**Root cause:** the mod's tests answered `mcp.call` with invented replies (`1 lines\nx`), and the pattern was written to fit them.

**Fix:** one pattern for both forms, `N line(s)` and one empty line; the lines are counted as native Read counts them; for a range the total is the last line that is known.

**Tests added:** `companion-mod.test.ts`: the redirect's record equals the native record of the same file, both recorded from one session (`scripts/record-hook-payloads.py`). The invented replies in that file now have codescout's form.

**Two more of the same line of code, found beside it (2026-12-27):** an empty file was shown as the text `0 lines`, and a range past the end as a file that holds codescout's error record. An empty file now has no text (Claude Code then says that the file is empty); on a refusal the native Read answers, and where the guard blocks it, the reason is codescout's.
