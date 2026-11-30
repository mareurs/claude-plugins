---
kind: entry
status: open
title: 'A hook on agent.spawn that adds the call shape to a neutral prompt kept most of the saving: B3 47% under control for Haiku, no misuse on the grep count, but 2.8 to 3.2 requests where the text in the prompt reached 2.0 (n=5 per model and task)'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:f86f7e50-b848-4a75-b974-11862c9f400e'
status_since: 2026-11-30
---

Fourth arm of the box-tool series (entries 2026-11-30-a-box-tool-of-a-mod-named-in-the-prompt-cut-haiku-cost-7-to, 2026-11-30-the-same-box-tool-with-sonnet-named-in-the-prompt-20-of-20 and 2026-11-30-with-the-call-shape-and-a-when-to-use-line-in-the-prompt-the). The prompt was the neutral control prompt (task and "reply with the number only"); a hook of the cbox mod on agent.spawn appended the same call-shape and when-to-use text of the shape arm to every spawn whose description started with "cbx ". 40 runs (2 models x 4 tasks x 5), random order, one wave. The brief reached 40 of 40 prompts (checked in the transcripts); the tool was used on B1 to B3 in 30 of 30 runs and on B4 in 0 of 10 (grep answered it, 3 files).

**Per cell (mean requests, mean input tokens; dynamic part = total minus requests x 34K).**

| task | Haiku control | Haiku shape in prompt | Haiku hook | Sonnet control | Sonnet shape in prompt | Sonnet hook |
|---|---|---|---|---|---|---|
| B1 | 181K | 113K | 101K (2.6 req, 13K dyn) | 86K | 86K | 109K (2.8 req, 14K dyn) |
| B3 | 247K | 77K | 130K (3.2 req, 21K dyn) | 150K | 77K | 110K (2.8 req, 15K dyn) |
| B4 | 86K | 87K | 76K (2.0 req, 8K dyn) | 77K | 77K | 76K (2.0 req, 8K dyn) |
| B2 | not comparable, see below | | 174K (4.2 req, 31K dyn) | | | 284K (6.6 req, 59K dyn) |

**Reading.**
- The hook carries most of the saving and none of the misuse: B3 is 47% (Haiku) and 27% (Sonnet) under control, B1 is 44% under control for Haiku, B4 stays at the control cost with no tool use. The text placed by hand in the prompt did better (77K on B3 for both models): with the hook, 16 of 20 runs on B1 and B3 took 3 or 4 requests (a second script, one run a fourth request) where 4 took 2; each extra request is 34K. What the second script did was not classified.
- The brief sits after the task and outside the indented block that the harness puts around a computed task. Whether the place or the harness frame costs the extra script was not tested.
- B2 is not scored against the earlier arms: its truth moved. The entry 2026-11-29-does-this-session-run-code-mode-proper-a-repl-tool-and-does (topic mods, created 2026-11-29) has status done, so the tool, which lists live entries only by default, counts 3 and the files count 4. Runs that trusted the tool answered 3 (2 Haiku, 1 Sonnet, each 2 to 3 requests); runs that checked with grep answered 4 and cost 161K to 402K. The tool says nothing about the closed entries it hides.
- A change the result calls for, not done: when the default hides closed entries, the result should say so in one line (hidden count and the argument that adds them), the lenient rule 6 of the IRON LAW.

Not tested: the main agent, the brief placed before the task, the tool unnamed, n above 5. Transcripts under subagents/ of session f86f7e50-b848-4a75-b974-11862c9f400e (descriptions "cbx B<n> <h|s><i>").
