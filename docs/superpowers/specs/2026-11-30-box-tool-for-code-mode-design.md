# A box tool for Code Mode agents

Date: 2026-11-30. Status: measured, not built into a shipped plugin. Author: session claude-plugins-f5.

## Problem

An agent in Code Mode (REPL and Poll) that must answer a question about the entries of the repository boxes (`docs/boxes/<box>/<collection>/*.md`) has no tool for it. It uses `find`, `grep` and file reads, and in a run of the control arm it made one nested call per entry (B2: 49 to 71 nested calls per run on average). The `codescout box --json` CLI already returns records, but no run of the earlier series called it (0 of 6 on a box-titles task, see the codemode box entry of the whole-file hint), so it is not found.

## Measured result (summary)

A mod tool `box` that returns entries as records, and a brief that names it with its call shape and one line on when to use it, took a subagent from 4 to 6 requests to 2 on questions about entry fields, on both Haiku and Sonnet. Nothing else changed in the setup. Details, tables and caveats are in the codemode box (see Evidence).

## The tool

Mod `cbox`, one tool, `tools.mcp__cbox__box`. Source: `2026-11-30-box-tool-for-code-mode-cbox.register.ts.txt` next to this file (a copy of `~/.claude-codemode/dev-mods/<session>/cbox/hooks/register.ts`).

| argument | meaning |
|---|---|
| query | text to find in titles and bodies; all live boxes unless box is set |
| box | a box or collection key (`bugs`, `knowledge/codemode`); with no query it lists that box, with none of the two it lists every collection |
| status | a status to keep, or `all` (default: every entry; each record carries its status) |
| topic | keep entries whose frontmatter `topics` or `tags` hold it |
| limit | default 20 |

It returns a JSON string: `{total, shown, entries:[{box,key,status,title,kind,created,topics,path,match,lead}]}`. `lead` is the first 300 characters of the entry body without template placeholders. The tool runs `codescout box --json` through `$.process.run` (the engine's PATH has no `codescout`, so it uses the absolute path of the self-bin; that path is a hash and must become a lookup before this ships) and reads each entry's frontmatter with `$.fs.read`, 80 entries at most.

## Evidence

All entries are in the box `knowledge/codemode`; every run is Haiku 5.5 or Sonnet 5.5 as a subagent, n=5 per cell, random order, one task per run.

1. `2026-11-30-a-box-tool-of-a-mod-named-in-the-prompt-cut-haiku-cost-7-to`: control against the tool named in the prompt, Haiku.
2. `2026-11-30-the-same-box-tool-with-sonnet-named-in-the-prompt-20-of-20`: same, Sonnet.
3. `2026-11-30-with-the-call-shape-and-a-when-to-use-line-in-the-prompt-the`: the prompt gives the call shape and a when-to-use line.
4. `2026-11-30-a-subagent-costs-34-0k-input-tokens-per-request-before-it`: the static baseline and the split of every figure into static and dynamic.
5. `2026-11-30-a-hook-on-agent-spawn-that-adds-the-call-shape-to-a-neutral`: the carrier. A hook on `agent.spawn` adds the brief to a neutral prompt.

### Tasks and truths (frozen at the time of the first run)

| task | question | truth |
|---|---|---|
| B1 | open entries of `bugs` with "companion mod" in the title | 2 |
| B2 | entries of `knowledge/codemode` created before 2026-11-30 with topic `mods` | 4 |
| B3 | open entries of `bugs` created before 2026-11-29 | 5 |
| B4 | files under `docs/boxes` that contain `turn.step` | 1, then 2, then 3 (other sessions add entries; score against the truth of the run) |

B1 to B3 ask about fields of an entry; B4 is a text count that `grep` answers in one call and is the control for misuse of the tool.

### Cost by arm

A subagent of this profile sends 34,060 input tokens (Haiku) or 34,040 (Sonnet) in its first request, with no tool call (n=3 each, identical). Every request of a run reads that prefix again, so total = requests x baseline + dynamic. A script is two requests; nested calls inside a script add none.

| model, task | control: requests, dynamic, total | tool named | call shape in the prompt |
|---|---|---|---|
| Haiku B1 | 4.2, 38K, 181K | 4.0, 31K, 168K | 2.8, 17K, 113K |
| Haiku B2 | 5.2, 66K, 243K | 4.2, 41K, 184K | 2.0, 10K, 79K |
| Haiku B3 | 5.6, 56K, 247K | 3.6, 31K, 153K | 2.0, 9K, 77K |
| Haiku B4 | 2.2, 11K, 86K | 3.0, 25K, 127K | 2.2, 12K, 87K |
| Sonnet B1 | 2.2, 11K, 86K | 3.2, 20K, 129K | 2.2, 10K, 86K |
| Sonnet B2 | 4.2, 34K, 177K | 3.0, 19K, 121K | 2.0, 9K, 77K |
| Sonnet B3 | 3.6, 27K, 150K | 3.0, 18K, 120K | 2.0, 8K, 77K |
| Sonnet B4 | 2.0, 8K, 77K | 2.0, 9K, 77K | 2.0, 8K, 77K |

Adoption: tool named, 15 of 15 Sonnet runs and 15 of 15 Haiku runs on B1 to B3; on B4, Haiku 3 of 5, Sonnet 0 of 5. Call shape in the prompt: 30 of 30 on B1 to B3, 0 of 10 on B4. Correctness: every run answered the truth of its time.

### What the numbers say

- The saving is the number of requests (4 to 6 to 2) and the dynamic part (27 to 66K to 8 to 10K). Two requests at 34K are 68K of the 77K floor; no tool lowers that floor.
- Naming the tool is not enough: the run spends a script to look at its schema (describeTool or searchTools) before the first call, which put a floor of 120K on the tool arm and made B1 cost 50% more than control with Sonnet.
- A line saying when not to use the tool ("for counting text in files, use grep") took Haiku's misuse on B4 from 3 of 5 runs to 0 of 5.

### Limits

n=5; two models; one family of tasks, written by the same session that wrote the tool; control, name-only and shape arms ran in three waves; the brief was written by hand in the prompt, so the carrier (below) is not tested; the main agent was not tested; the tool unnamed was not tested in this series (the whole-file series of the same box measured 2 of 18 for an unnamed tool); `tok.py` of the peer session counted empty stream entries as requests, so request counts were recomputed from the messages with non-zero usage.

## Design decisions to take

The IRON LAW of the repository applies: a design that adds a surface names the rule it costs.

1. **Carrier of the brief.** The text with name, call shape and when-to-use must reach every subagent and the main agent without a hand-written prompt. Options:
   - a hook on `agent.spawn` in the mod (the peer session measured a one-sentence hint through it: adoption 18 of 18 on the whole-file tool). Costs rule 4 (token economy) a little per spawn, and only works where the mod is loaded;
   - one line in the SubagentStart pointer of `codescout-companion` (about 3.4 KB today, capped at 5000 B by `tests/test-subagent-guidance.sh`). Reaches every profile; costs the byte budget of that payload;
   - the tool description alone: not enough, the name-only arm already had it.
   Measured (entry 5): `agent.spawn` is as good as the same text typed in the prompt, before or after the task, in a wave of the same hour (B1 and B3 together: Haiku 41 to 49% less than control, Sonnet 12 to 21% less; no use of the tool on the grep count). The earlier 77K floor of the typed text did not reproduce that day, so the figures of the earlier arms do not compare with later ones. Decided (entry `2026-11-30-the-box-tool-with-its-brief-added-by-agent-spawn-30-of-30`, 40 runs at 28ea7d68, 30 of 30 use on B1 to B3, 0 of 10 on B4): `agent.spawn` holds and the brief stays in the mod, because a SubagentStart line would name a tool that other profiles lack. The tool listed live entries only (commit 8a11e2a8 changed the default to every entry, `hidden` removed), and the answer to "how many entries ... carry the topic" was right in 13 of 30 tool runs against 10 of 10 in control; with the default changed to every entry (status in each record), B2 and B3 were right in 20 of 20 runs at 30 to 50% under control.
2. **Where the tool lives.** A dev mod lives in the session folder. Shipping needs a plugin in the repository (`cbox` or part of `codescout-companion`'s mod), with the codescout path resolved by lookup, not by hash. A subcommand of the codescout CLI (`codescout box --json find ... --fields ...`) that returns the same records would remove the mod's frontmatter reads and the path problem, and any agent could call it from `run_command`; it costs rule 1 (one model, one method) if the mod stays beside it. Decision for the codescout owners.
3. **Records, not prose.** The tool returns a JSON string. The structuredContent series of the same box found that a script receives `structuredContent` as a string and text blocks as text; the tool uses text so that no switch of the server is needed.
4. **Scope of the tool.** Read only. It does not file, close or edit an entry; `codescout box add` stays the one way to write.

### What the 34K prefix holds

Read from the `prompt_snapshot` and attachment entries of one Haiku subagent transcript (`subagents/agent-*.jsonl`, first request: 34,235 tokens read from cache). The snapshot gives characters per piece, not tokens; the token column spreads the measured total in proportion to characters (2.75 characters per token), so it is an estimate, good to about 20%.

| Piece | Chars | Tokens (est.) | Share |
|---|---|---|---|
| Skill listing (92 skills) | 29,994 | 10,900 | 32% |
| CLAUDE.md files (global 3.7K, project 20.1K, local 1.7K) | 25,487 | 9,300 | 27% |
| REPL tool description: rules prose | 6,734 | 2,450 | 7% |
| REPL tool description: globals (`$`, `edit`, `file`...) | 9,315 | 3,400 | 10% |
| REPL tool description: `interface Tools` (built-in tool signatures) | 8,991 | 3,270 | 10% |
| REPL Git block and input schema, Poll tool | 3,273 | 1,190 | 4% |
| System prompt | 3,126 | 1,140 | 3% |
| SubagentStart hook (companion pointer) | 3,231 | 1,180 | 3% |
| Environment, model, session context, MCP list, task prompt | 3,883 | 1,410 | 4% |
| Total | 94,034 | 34,235 | 100% |

- A subagent receives **no MCP server instructions** (`claude-code#29655`): the instructions of codescout and the other servers are not in the 34K.
- The two largest pieces, the skill listing and the CLAUDE.md files, are 59% of the prefix and both depend on the profile and the repository. The Code Mode tool description (about 27% in all) is the same in every profile.
- The snapshot stores each tool twice (`description` and `schema`), so its raw size (55,804 chars for the tools) is double the real size (28,300).
- A lever that changes every figure above: a subagent type with a short skill listing, or a project CLAUDE.md that a subagent does not load. Neither is measured here.

## Not measured, in order of value

1. The brief placed before the task, and the main agent (no subagent, the brief in the SessionStart pointer). The `agent.spawn` carrier is measured (entry 5 of the Evidence list).
2. The 34K prefix, measured in characters per piece above; not measured: the effect of removing a piece (a shorter skill listing, no project CLAUDE.md) on a run.
3. The main agent: no subagent, the brief in the SessionStart pointer.
4. More box tasks (decisions, `supersede` chains, anchors), a tool unnamed, and a second profile.

## Reproduce

The scripts are in the temporary scratchpad of the session (`tok.py` and `subs2.py` of session claude-plugins-b9 count tokens and scripts; the launch loop is in the REPL history of session claude-plugins-f5) and are not kept; the task texts and truths above are enough to rerun. The measure: transcripts of the subagents under `~/.claude-codemode/projects/<project>/<session>/subagents/agent-<id>.jsonl`; input tokens are the sum of the three input fields of each distinct assistant message with non-zero usage. Baseline: a subagent with the task text and "Do not call any tool. Reply with the single word ok."
