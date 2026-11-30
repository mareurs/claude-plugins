---
kind: entry
status: open
title: 'A whole-file tool named in the prompt: Haiku symbols tasks drop from about 16 scripts to under 5'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: measurement 2026-11-30
status_since: 2026-11-30
topics:
- codemode
- tools
---

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>

A whole-file tool registered by a mod cut the work of three symbols tasks by about 80% in scripts and input tokens, once the prompt named it.

**Setup.** Tool `file_overview` (mod `cslab`, registered with `$.tool.register`): one call returns the top-level symbols of a file with kind, start, end, span and exact uses (references minus the declaration). It wraps `symbols` and one `references` per symbol through `$.mcp.call`. Haiku subagents, tasks H, K, L, n=3 each, same repository and prompts as the base cells. The prompt told the agent to call `file_overview` first, to `JSON.parse` its string and to trust `uses`.

**Result (mean per run).**

| task | scripts base → lab | input tokens base → lab |
|---|---|---|
| H | 16.7 → 5.0 | 497K → 138K |
| K | 16.0 → 2.7 | 458K → 94K |
| L | 15.7 → 2.7 | 452K → 93K |

The tool was called in 9 of 9 runs. All 9 answers were identical across runs of a task (H: readViaShell 24 1, sweepAlive 25 1; K: fmtCall 6 8, equal to the `references` truth of the base run). One script error in 9 runs. In 3 of 3 H runs the agent still re-counted uses with grep once, which cost 1 to 4 extra scripts.

**Two limits.**
- Without the prompt sentence the tool was called in 2 of 9 runs (a lab tool in the list is not enough; the description must say what it replaces).
- A mod tool result must be a string or an array: an object is refused by the engine ("does not match its output shape"), so the script gets a JSON string and must `JSON.parse` it. The description says so.

**Not shown.** One repository, one model (Haiku), n=3. Sonnet and a prompt without the sentence were not run in this arm.
