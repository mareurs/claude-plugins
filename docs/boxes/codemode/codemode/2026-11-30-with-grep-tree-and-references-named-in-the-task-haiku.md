---
kind: entry
status: open
title: With grep, tree and references named in the task, Haiku scripts used 2 to 6 scripts, read the result themselves and filtered nothing in code
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: 9 Haiku subagents in this Code Mode session, 3 tasks x 3 runs, 2026-11-30, the codescout tool named in the task
status_since: 2026-11-30
topics:
- code-mode
- repl
- codescout
- list-tools
---

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>

**What:** the task named the codescout tool (E: grep for "isRepl" in codescout-companion/hooks; F: tree of hooks/core, count of .mjs files and the non-test ones; G: references of isRepl in register.ts). All nine answers were right (E: the 8 lines; F: 16 and 9 names; G: 8 references, line 43 being the declaration; the agents said so). Scripts per run: E 2, 2, 4; F 6, 6, 4; G 6, 6, 4. Nested result bytes against the bytes the model saw (rough): E 14.8/10.0 KB, 9.5/5.3, 3.7/5.2; F 11.9/8.1, 16.6/6.6, 23.5/7.5; G 11.3/13.4, 19.7/8.9, 11.8/6.9.

**How the scripts used the result:** not as data. Every run printed the result (`preview(JSON.stringify(r), 2000..4000)`, `self.log(preview(...))`, `txt.slice(0, 4000)`) and read it in the next turn; none filtered or counted in code (no .filter, .map or regex on a codescout result). The extra scripts went to setup, not to the task: tools.list() or searchTools("codescout tree") to find the tool name (8 of 9 runs), describeTool (5 of 9), workspace activate (7 of 9), then one retry for an argument (F run 1: tree with glob descended into fixtures/ and counted 18, the agent noticed; E run 3: grep repeated with include_hidden; G run 2 and 3 also called grep or symbols to check the references). The results were small (under 25 KB), so reading them cost little; that is why nothing was filtered.

**What it means:** on a small result a script has no reason to filter, so a stable object would not have saved much here; the shape probing of the symbols task (fact of the same day) was the larger cost, and it came from a big file whose result was buffered. Setup overhead (discovery, activate) is 1 to 3 of 2 to 6 scripts and is the same for any tool shape: the lever there is a tool.describe advice or a first-turn hint, not the output format. Prediction 2 of the horizon experiment (composition tasks gain from objects) is neither confirmed nor refuted: these tasks did not compose results.
