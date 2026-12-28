---
kind: entry
status: fixed-verified
title: 'A subagent pays 14 to 31 calls to read one 83 to 175 KB text file: native `Read` is blocked outside four exemptions and `read_file` returns about 9 KB per call'
closed: 2026-12-28
created: 2026-12-20
entry_kind: friction
friction_kind: gate-too-strict
log:
- '2026-12-20 inbox created codescout:ed4fc7b4-ee55-4681-b51b-c8fc01684e32'
- '2026-12-28 inbox -> fixed-verified codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: med
status_since: 2026-12-28
tool: read_file
---

**Observed 2026-11-21, session 150acfa9 (deep audit, 9 Haiku subagents, one digest file each in the session scratchpad under `~/.cache/cc-tmp/…/scratchpad/mine/out/`).**

**The brief** told each subagent to read its file with native `Read`, 300 lines per call, which is 3 or 4 calls for a 175 KB file.

**What happened, from the 8 reports that came back:** all 8 say the companion hook blocked native `Read`. Each loaded `mcp__codescout__read_file` with `ToolSearch` and read through it. The slices they report: "about 35 lines per call", "about 50 lines", "45 to 50 lines", "about 25 lines". Tool calls per subagent, from the harness usage lines: 14, 14, 14, 17, 22, 25, 25, 31. Tokens per subagent: 95,783 to 177,792.

**Result quality:** 1 of 8 stopped with a partial read and said so (`F-02`: "slices were non-contiguous and clipped … I could not confirm full coverage"). 2 more reported cut windows or windows out of order (`C-01`, `H-03`). 5 read the whole file.

**Cause, read in the code:** `pre-tool-guard.mjs` (`../claude-plugins/codescout-companion/hooks/`), branch `toolName === 'Read'`: it exits early only for `isBinaryImage`, `isSkillPayload`, `isHarnessOutput` (a path with `/tool-results/`) and `isConfigDir` (`~/.claude/`, `~/.claude-*`). Every other path ends in `enforce(…)`, the last one with "codescout reads files through its tracked, buffer-aware reader". A session scratchpad is not in the list. `read_file` then applies the inline budget of 9,000 bytes to a plain text file as it does to source.

**Not explained:** in the main session, native `Read` of a `.txt` in the same scratchpad directory succeeded (3 lines, `limit=3`) minutes after the subagents were blocked. I read no code that accounts for it.

**Recovery that worked:** split each file into parts of at most 6.5 KB at block boundaries and brief the subagent to read one part per `read_file` call, 6 calls in parallel. A part comes back whole in one call (tested on one part before the second dispatch).

**Which admission rules:** three or more calls to recover; one subagent did not recover; the brief author must shape the data around the reader.

**Wanted, one of:** (a) the session scratchpad joins the exemptions of the `Read` gate: it holds work files, not project source, and the harness names it as the place for them; (b) `read_file` on a non-source, non-markdown file outside the project root returns a larger page when the caller passes an explicit line range; (c) the block text for a non-source file says the page size, so the caller plans the calls ("about 9 KB per call; this file is 175 KB").

**Dispatch defect on my side, recorded so the number is read correctly:** I tested the brief's read path in the main session only, never as a subagent. The reports are the first time I saw the block.

**Moved from:** codescout `quality/frictions` entry `2026-11-21-a-subagent-pays-14-to-31-calls-to-read-one-83-to-175-kb-text` (2026-12-20): the text or hook named here lives in this repository.

## Closed

Native `Read` of the Claude Code session scratchpad passes the guard (`isScratchpad` in `hooks/core/guard-rules.mjs`, the engine's own path rule). A session that works inside a scratchpad keeps the guard. Released in codescout-companion 1.30.9.

**Seen live, 2026-12-28 (one run, 0.42 USD):** a sonnet subagent of a headless session read a file of 124 KB with 2 native `Read` calls and no refusal.

- **SHA:** 593699dde5f4e2832b95b8cd4448e458c786117c, 1808aa001733757a1689ff9e51db3cd3ae684a66 (main)
- **patch-id:** 373b879cb75fe8f0ceacaef28f9471ee5c3274c5, 0e53d96479a1bc8d0255a04e234e94b0fcc58be5
