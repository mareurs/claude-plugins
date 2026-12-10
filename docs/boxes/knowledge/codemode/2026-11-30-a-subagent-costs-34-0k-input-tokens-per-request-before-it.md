---
kind: entry
status: open
title: A subagent costs 34.0K input tokens per request before it does anything, so 80 to 90% of every figure in the box-tool series is static; the dynamic part is 8 to 66K
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:f86f7e50-b848-4a75-b974-11862c9f400e'
status_since: 2026-11-30
---

**Baseline.** A subagent that is told not to call a tool and to reply ok sends one request of 34,060 input tokens (Haiku) or 34,040 (Sonnet), n=3 each, identical across runs. The shape prompt of the box-tool series adds 197 tokens (34,257 and 34,237). The 34K is the system prompt, the tool definitions, the MCP server instructions and the skill list of this profile; it is read again by every request of the run. A script costs two requests (one writes it, one reads its output); nested calls inside a script add none.

**Split used below.** total = requests x baseline + dynamic. Requests are the distinct assistant messages with non-zero usage of the transcript (tok.py counted the empty stream entries too and overcounted them). dynamic is what the run added to the baseline: its prompt growth, scripts and results.

| model, task | control | name only | shape |
|---|---|---|---|
| Haiku B1 | 4.2 req, dyn 38K, total 181K | 4.0, 31K, 168K | 2.8, 17K, 113K |
| Haiku B2 | 5.2, 66K, 243K | 4.2, 41K, 184K | 2.0, 10K, 79K |
| Haiku B3 | 5.6, 56K, 247K | 3.6, 31K, 153K | 2.0, 9K, 77K |
| Haiku B4 | 2.2, 11K, 86K | 3.0, 25K, 127K | 2.2, 12K, 87K |
| Sonnet B1 | 2.2, 11K, 86K | 3.2, 20K, 129K | 2.2, 10K, 86K |
| Sonnet B2 | 4.2, 34K, 177K | 3.0, 19K, 121K | 2.0, 9K, 77K |
| Sonnet B3 | 3.6, 27K, 150K | 3.0, 18K, 120K | 2.0, 8K, 77K |
| Sonnet B4 | 2.0, 8K, 77K | 2.0, 9K, 77K | 2.0, 8K, 77K |

**Reading.**
- 68K of a 77K run is the baseline of two requests; the box tool took the dynamic part of B2 and B3 from 27 to 66K to 8 to 10K.
- The cost that remains after the shape prompt is the floor of two requests (68K), which no prompt can lower; only a cheaper prefix or a main-agent answer with no subagent does.
- What was called "the cost of the box task" before this entry was mostly the number of requests. A reading that counts requests (2 against 4 to 6) says the same as the totals and is easier to compare across profiles, because it does not move with the size of the prefix.
- Not measured: which part of the 34K the skill list and the MCP instructions hold.
