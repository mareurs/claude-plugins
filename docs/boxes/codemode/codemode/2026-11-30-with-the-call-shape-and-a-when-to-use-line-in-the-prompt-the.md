---
kind: entry
status: open
title: With the call shape and a when-to-use line in the prompt, the box tool cost 77 to 86K on field questions for both models and was never used on the grep count (n=5 per model and task)
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:f86f7e50-b848-4a75-b974-11862c9f400e'
status_since: 2026-11-30
---

Third arm of the box-tool series (entries 2026-11-30-a-box-tool-of-a-mod-named-in-the-prompt-cut-haiku-cost-7-to and 2026-11-30-the-same-box-tool-with-sonnet-named-in-the-prompt-20-of-20). The prompt gave the tool's name, the argument object, the shape of the JSON it returns, and one line: use it for the fields of box entries (status, created, topics, title), use grep to count text in files. 40 runs (2 models x 4 tasks x 5), random order, one wave. All answers equal the truth at the time (B4's truth had grown to 3 files by then); one Sonnet B2 run answered with a sentence that ends in 4.

**Per cell (mean scripts, mean nested calls, mean input tokens, runs that used the tool).**

| task | Haiku control | Haiku name only | Haiku shape | Sonnet control | Sonnet name only | Sonnet shape |
|---|---|---|---|---|---|---|
| B1 | 181K | 168K | 113K (1.8, 1.8, 5 of 5) | 86K | 129K | 86K (1.2, 1.2, 5 of 5) |
| B2 | 243K | 184K | 79K (1.0, 1.4, 5 of 5) | 177K | 121K | 77K (1.0, 1.0, 5 of 5) |
| B3 | 247K | 153K | 77K (1.0, 1.0, 5 of 5) | 150K | 120K | 77K (1.0, 1.0, 5 of 5) |
| B4 | 86K | 127K | 87K (1.2, 2.4, 0 of 5) | 77K | 77K | 77K (1.0, 1.0, 0 of 5) |

**Reading.**
- 77K is the cost of one script in this setup: both models reach it on B2 and B3 (14 of 20 cells at 77 to 79K), against 150 to 247K in control. The floor of 120K in the name-only arm was the script that looks the tool up.
- The line about grep removed the misuse: Haiku used the tool on B4 in 3 of 5 runs when only the name was given, in 0 of 5 here, and the cost went back to control (87K against 86K).
- Where control is already cheap (B1) the shape arm is level with control for Sonnet (86K) and 38% under it for Haiku (113K against 181K); two Haiku runs still spent a second script.
- The brief is the carrier: the same text could ride in a mod hook on agent.spawn or in the SubagentStart pointer. Not tested: that carrier, the main agent, the tool unnamed, other box tasks, n above 5. The control, name-only and shape arms ran in three waves, not one.
