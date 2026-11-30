---
kind: entry
status: open
title: 'Symbols with the real depth 0 default right after a server restart: 25 of 26 runs met uses=?; C and H cost the same as warm, K with Sonnet 62% more (n=3 to 5, 4 launches refused by the 20-subagent limit)'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:f86f7e50-b848-4a75-b974-11862c9f400e'
status_since: 2026-11-30
---

Sixth entry of the symbols series: the cold start on the real change (build with 3819098d0). The codescout server was restarted from /mcp and the wave was launched at once, with no call of mine before it (a probe would have warmed it). The prompt is the plain one. 26 runs, not 30: the harness refuses more than 20 subagents at once, and 4 launches (2 of C Sonnet, 2 of K Haiku) were refused; they were not retried (the refusal says not to). Cells: C Haiku 5, C Sonnet 3, H 5 and 5, K Haiku 3, K Sonnet 5.

**What the runs met.** In 25 of 26 transcripts the first overview came back with "[uses] uses counted for 0 of 45 symbols: the 2 s budget is spent" and uses=? on every symbol; the language server was cold for the whole first minute of the wave (it was launched in groups of 10 in parallel).

**Per cell (mean requests, mean input tokens; the warm figures of entry 5 in brackets).**

| task | model | cold | (warm) |
|---|---|---|---|
| C | Haiku | 2.8, 114K | (124K) |
| C | Sonnet | 2.0, 77K, n=3 | (76K) |
| H | Haiku | 4.2, 179K | (153K) |
| H | Sonnet | 3.4, 139K | (187K) |
| K | Haiku | 5.3, 236K, n=3 | (289K) |
| K | Sonnet | 6.2, 274K | (169K) |

26 of 26 answers right in content.

**Reading.**
- On C and H the cold start costs nothing visible: they read spans and mention counts, which the use count does not give. The cold figures are within the noise of the warm ones (and below them in three of the six cells).
- On K, the task that asks for the count, the Sonnet runs cost 62% more cold than warm (274K against 169K; 5 to 9 requests against 3 to 5); the Haiku runs (n=3) show no rise (236K against 289K). The cold K runs found the count by other means (references, grep), as before uses existed, but with the children already off the page.
- Mean requests: the 2 s budget on this file is spent while rust-analyzer starts; by the third call of the main session earlier the counts were complete. A fresh session therefore pays the cold cost on its first symbols calls only when the task asks for counts.

Limits: n=3 to 5 per cell; one file; one restart; the wave filled 20 subagent slots at once, which is more load than one session usually puts on the server.
