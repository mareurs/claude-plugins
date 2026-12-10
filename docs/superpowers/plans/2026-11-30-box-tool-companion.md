# The box tool in codescout-companion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the read-only tool `box` inside `codescout-companion`, and carry its brief to every subagent through `agent.spawn`.

**Architecture:** A new hooks module `hooks/box-tool.ts` exports `registerBoxTool(on)`; `register.ts` calls it inside `register`. The tool registers on `session.start` and answers on `tool.run`. One `agent.spawn` hook adds the brief to a subagent prompt when the tool is registered.

**Tech Stack:** TypeScript hooks module (Claude Code mod API, no `node:`, no `import()`, no `require(`), `claude plugin test`, bash test suites.

**Spec:** `docs/superpowers/specs/2026-11-30-box-tool-companion-design.md` (this build); `docs/superpowers/specs/2026-11-30-box-tool-for-code-mode-design.md` (the tool's contract and the measurements); lab source `docs/superpowers/specs/2026-11-30-box-tool-for-code-mode-cbox.register.ts.txt`.

## Global Constraints

- Tool name `box`, so the script name is `tools.mcp__cbox__box` only if the mod is called `cbox`; in the companion the name is whatever `$.tool.register` yields. **Read the real name in Task 1 Step 1 and use it in the brief.**
- Arguments: `query`, `box`, `status` (default live entries; `all`), `topic`, `limit` (default 20). Result: a JSON string `{total, shown, entries:[{box,key,status,title,kind,created,topics,path,match,lead}]}`; `lead` is the first 300 characters of the body; the pool reads 80 entries at most.
- Read only. `codescout box add` stays the one way to write.
- A hooks module has no `node:` specifier, no `import(`, no `require(` (`tests/test-companion-mod.sh` pins it).
- No hash of the codescout binary in any source file.
- Agent-facing text states the present only, no history, and is short (IRON LAW rule 4).
- Every registration has a `.catch(($, e, next) => next(e))`; the tool must never throw into the guards.
- Commit by explicit path, never `git add -A`. No push. No version bump inline (`release.sh` only).

## Review Focus

- A box key that does not exist: the tool returns `{total:0, shown:0, entries:[], error:"…"}`, not an exception.
- An entry with CRLF line endings or no `topics` field: `created` and `topics` come back without a throw.
- `topic` with more than 80 candidates: the filter must see every candidate, not the first 80 only (the lab source filters the capped pool; fix it).
- codescout absent from the tool pool: the tool is not registered and the spawn block is not added.
- A prompt that already holds the brief (a resumed or forked spawn): the block is added once.

---

### Task 1: The tool

**Files:**
- Create: `codescout-companion/hooks/box-tool.ts`
- Modify: `codescout-companion/hooks/register.ts` (import and one call inside `register`, after the alive hooks)
- Test: `codescout-companion/tests/companion-mod.test.ts` (new tests at the end)
- Modify: `tests/test-companion-mod.sh` (the no-Node check covers `box-tool.ts` as well)

**Interfaces:**
- Produces: `export function registerBoxTool(on: any): void`; `export const BOX_BRIEF: string` (used by Task 2); `export async function boxSearch($: any, input: BoxInput): Promise<string>` (the JSON string); `type BoxInput = { query?: string; box?: string; status?: string; topic?: string; limit?: number }`.
- Consumes: the lab source for `frontValue`, `frontList`, `leadOf` (copy, keep behaviour), `$.mcp.call`, `$.process.run`, `$.fs.read`, `$.tool.list`.

- [ ] **Step 1: Probe the host, in a real session, three facts; write them in the file header comment.** (a) The name a tool gets from `$.tool.register({name:'box'})` inside the companion (`tool.list` shows it). (b) Whether `$.mcp.call('codescout','run_command',{command:'codescout box --json …'})` returns a `--json` of 20 KB whole, or a buffer envelope. (c) Whether a relative `import … from './box-tool.ts'` loads in a hooks module (`claude plugin validate codescout-companion`). Decide the runner from (b): inline through `run_command` when whole; otherwise `$.process.run([bin, 'box', '--json', …])` with `bin` = the newest `~/.cache/codescout/self-bin/*/codescout` (found with one `$.process.run(['sh','-c','ls -t …'])`, cached per session). If (c) fails, name the file `box-tool.mjs` and add the `@ts-expect-error TS7016` line as `register.ts` does for the cores.
- [ ] **Step 2: Write the failing tests** in `companion-mod.test.ts`, using the file's `setup` / `world` helpers and an `on('tool.register', …)` mock:
  - `box tool: session.start registers the tool when codescout is in the pool` (`tool.register` seen once, with `inputSchema.properties` holding the five arguments).
  - `box tool: no codescout in the pool, nothing is registered`.
  - `box tool: query + box runs "box <key> find <query>" and returns records with created, topics and lead read from the entry files` (assert `total`, `shown`, and `entries[0].lead.length <= 300`).
  - `box tool: no query lists the collection; status "all" passes --all; the default keeps only live entries`.
  - `box tool: topic filters every candidate, not the first 80` (100 entries, the 90th holds the topic; expect `total` 1).
  - `box tool: an unknown box returns an error field, not a throw`.
  - `box tool: CRLF frontmatter and a missing topics field do not throw`.
  - `box tool: the collections of the root view are addressed by address (knowledge-log/claude-mod-session-log), never by the bare key`.
  - `box tool: status "all" with a query passes --all to find, so a closed entry is found`.
  - `box tool: with no box key, each record's box is read from its path (docs/boxes/<box>/<collection>/…)`.
  - `box tool: {shown:false, not_shown:"…"} from the CLI becomes {total:0, shown:0, entries:[], error:<not_shown>}`.
- [ ] **Step 3: Run `claude plugin test codescout-companion`.** Expected: the new tests FAIL (`registerBoxTool` not defined).
- [ ] **Step 4: Implement `box-tool.ts`.** Port the lab source: same schema and description text (trim it; keep the JSON shape line), same dedupe by `path`, same 80-entry pool. Changes from the lab source, scouted against the real `codescout box --json` output (recon entry "box-tool: the lab source reads the codescout box JSON wrongly in four places"): list the root `collections` by `address`, not `key`; pass `--all` to `find` as well as to `list` when `status` is `all`; read `box` from the path of a hit; map `shown:false` to the `error` field from `not_shown`; the runner chosen in Step 1; apply `topic` before the 80 cap by reading frontmatter for all candidates up to a pool of 200, then cap to 80 reads only when `topic` is unset; wrap the whole answer in try/catch returning `{total:0,shown:0,entries:[],error:<first 200 chars>}`; register only when `$.tool.list()` holds a `mcp__codescout__` tool.
- [ ] **Step 5: Wire it.** In `register.ts` import `registerBoxTool` and call it in `register`. Extend the no-Node check in `tests/test-companion-mod.sh` to loop over `register.ts` and `box-tool.ts`.
- [ ] **Step 6: Run `claude plugin test codescout-companion`, `claude plugin validate codescout-companion` and `bash tests/test-companion-mod.sh`.** Expected: PASS, every hook "with .catch".
- [ ] **Step 7: Commit** `codescout-companion/hooks/box-tool.ts codescout-companion/hooks/register.ts codescout-companion/tests/companion-mod.test.ts tests/test-companion-mod.sh` with message `feat(companion-mod): a box tool for Code Mode agents`.

### Task 2: The brief on agent.spawn

**Files:**
- Modify: `codescout-companion/hooks/box-tool.ts` (`BOX_BRIEF`, the `agent.spawn` hook inside `registerBoxTool`)
- Test: `codescout-companion/tests/companion-mod.test.ts`

**Interfaces:**
- Consumes: Task 1's `registerBoxTool`, the tool's registered name.
- Produces: `BOX_BRIEF` text of three parts (name and call shape; when to use; when not: "for counting text in files use grep"), at most 400 characters.

- [ ] **Step 1: Write the failing tests:**
  - `box brief: agent.spawn appends BOX_BRIEF to the prompt when the tool is registered` (assert the prompt starts with the original text and ends with the block).
  - `box brief: no tool registered, the prompt is unchanged`.
  - `box brief: a prompt that holds the brief gets it once`.
  - `box brief: BOX_BRIEF is at most 400 characters and names the tool, its call shape, and grep`.
- [ ] **Step 2: Run `claude plugin test codescout-companion`.** Expected: FAIL.
- [ ] **Step 3: Implement** the hook: `on('agent.spawn', async ($, e, next) => next(registered && !e.prompt.includes(BOX_BRIEF) ? { ...e, prompt: e.prompt + '\n\n' + BOX_BRIEF } : e)).catch(($, e, next) => next(e))`. `registered` is set by the `session.start` hook of Task 1. Pinned keys of `AgentSpawnInput` stay untouched.
- [ ] **Step 4: Run the three commands of Task 1 Step 6.** Expected: PASS.
- [ ] **Step 5: Commit** the two files with `feat(companion-mod): carry the box tool brief on agent.spawn`.

### Task 3: Measure and decide the carrier

**Files:**
- Create: an entry in the box `knowledge/codemode` (through `codescout box knowledge/codemode add`)

- [ ] **Step 1: Reload the plugin** (`/reload-plugins`) in a Code Mode profile (`~/.claude-codemode`), and check that the tool is in the list.
- [ ] **Step 2: Run B1 to B4** of the spec's table, neutral prompt (no tool named), n=5, Haiku and Sonnet, random order, one task per run. Score each answer against the truth of the day. Count requests from messages with non-zero usage.
- [ ] **Step 3: File the result** in `knowledge/codemode`: adoption per task, requests, total tokens against the control column of the spec. Record the decision: `agent.spawn` holds (adoption 30 of 30 on B1 to B3, 0 of 10 on B4 as in the shape arm), or the line moves to the SubagentStart pointer (3336 B today, cap 5000 B in `tests/test-subagent-guidance.sh`).
- [ ] **Step 4: Run `./tests/run-all.sh`.** Expected: PASS. Then stop: a release is `./scripts/release.sh codescout-companion patch` with `NO_PUSH=1`, run only when the operator asks.
