# Companion tool hooks as a Claude Code mod — Implementation Plan (Phase 0 + Phase 1)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Claude Code, a tool call starts no process from `codescout-companion`: its PreToolUse/PostToolUse work runs in the companion's mod on `tool.call`, while Codex keeps the same checks as command hooks from its own manifest.

**Architecture:** Each check becomes a pure core (`hooks/core/*.mjs`, no `node:` import) that takes the classic hook input and an `io` port and returns a decision. Two thin entries call it: the existing command hooks (Codex) with `io-node.mjs`, and `hooks/register.ts` (Claude Code mod) with `io-mod.mjs`. Codex reads `.codex-plugin/plugin.json` → `hooks/codex-hooks.json`; Claude Code reads `.claude-plugin/plugin.json` → `hooks/hooks.json` (modules + non-tool command hooks). `codescout-redirect` moves into the companion's mod as its first registrations.

**Tech Stack:** Node ESM (`.mjs`), TypeScript hooks module (`register.ts`, Claude Code 2.1.332 mod API), bash test suites, `claude plugin validate` / `claude plugin test`, Codex app-server `hooks/list`.

**Spec:** `docs/superpowers/specs/2026-11-28-tool-call-mods-design.md`. buddy (Phase 2) and sdd + hint-echo (Phase 3) get their own plans after this one ships.

## Global Constraints

- A core under `codescout-companion/hooks/core/` has no `import ... 'node:...'`, no `require(`, no `import(`. A test fails otherwise.
- Every `tool.call` hook in `register.ts` ends in `.catch(($, e, next) => next(e))`: a failing hook hands the call on unchanged (fail open).
- No process start on the hot path of a tool call in the mod, except the ones Task 6 lists with their VDI cost.
- `hooks/hooks.json` (Claude Code) holds `modules` and no PreToolUse/PostToolUse command hook that the mod replaces; `wake-on-job-end` stays a command hook in both files.
- `hooks/codex-hooks.json` holds only `description` and `hooks` (Codex `HooksFile` is `deny_unknown_fields`) and only handler `type: "command"`; every `command` is one string (no `args`).
- Agent-facing text (deny reasons, context) is byte-identical between the command hook and the mod for the same input.
- Codex approval keys change with the hooks file path: the release notes say every Codex user approves the companion hooks once more.
- Repository text in English; the repository is public: no employer, account type or security product in any file or commit message.
- On this machine a plugin's hooks load from the repository's working tree (memory `plugin-load-channels`): a change to `hooks.json` or `register.ts` on `main` reaches every running session at its next `/reload-plugins`. Execute this plan in a git worktree (superpowers:using-git-worktrees) and merge after Task 10.

## Review Focus

1. **The mod is not loaded** (old Claude Code, mods never approved, a policy bypassing `tool.call`): the user must see one line saying the guards are off, not silence. Test in Task 9.
2. **A subagent's tool call** (`e.agentId` set): the guards apply to subagents as the command hooks did (pre-tool-guard treats subagents differently from the main agent for `block_reads: false`). Test in Task 7.
3. **A profile that still has the `codescout-redirect` plugin installed** next to the new companion: the redirect would answer twice. Test in Task 10.
4. **Windows paths** (`C:\...`, backslashes) through `io-mod.mjs` and the `.git` ancestor walk: the same decision as on POSIX. Test in Task 3.
5. **A `.git` FILE** (linked worktree) versus a `.git` directory, and a cwd below the repository root: `worktree-write-guard` and `explore-inject` decide as with `git rev-parse`. Test in Task 3.

---

## Phase 0 — preconditions (measurements; no product code)

Each task records its result under a new heading `## Phase 0 results` at the end of the spec and commits the spec. A result that contradicts the spec stops the plan and goes to the operator.

### Task 0.1: The VDI's event table

**Files:** Modify: `docs/superpowers/specs/2026-11-28-tool-call-mods-design.md` (append `## Phase 0 results`)

- [ ] **Step 1:** Ask the operator for the `== events` block of `scripts\mod-probe\run\summary.txt` from the VDI run on `experiments-win`.
- [ ] **Step 2:** Record which events show `reached` and which `BYPASSED`. Pass: `tool.call` shows `reached`. Fail: stop and report to the operator.
- [ ] **Step 3:** Commit the spec: `docs(spec): tool-call mods: phase 0 VDI event table`.

### Task 0.2: Codex 0.172 reads `.codex-plugin/plugin.json` and its hooks file

**Files:** Create (scratchpad, not committed): a probe plugin `codex-manifest-probe/` with `.claude-plugin/plugin.json`, `.codex-plugin/plugin.json` (`"hooks": "./hooks/codex-hooks.json"`), `hooks/hooks.json` containing `{"hooks": {...one PreToolUse command...}, "modules": ["./register.ts"]}` and `hooks/codex-hooks.json` with one different PreToolUse command.

- [ ] **Step 1:** Under a scratch `CODEX_HOME`, register the probe as a local marketplace plugin and call app-server `hooks/list` (reuse `AppServer` and `plugin_hooks` from `scripts/sync-codex.py`).
- [ ] **Step 2:** Pass: exactly the `codex-hooks.json` command is listed, with key `<plugin>@<marketplace>:hooks/codex-hooks.json:pre_tool_use:0:0`, and no manifest or hooks parse warning. Record the key format.
- [ ] **Step 3:** Also list with `.codex-plugin/` removed. Expected: Codex falls back to `.claude-plugin` and `hooks/hooks.json` fails to parse (`modules`). Record the observed error: it confirms why the split is needed.
- [ ] **Step 4:** Commit the spec result.

### Task 0.3: `tool.call` in subagents, `Agent` input rewrite, `$.vcs.status` cost, plugin order

**Files:** Modify: `scripts/mod-probe/hooks/register.ts`, `scripts/mod-probe/summarize.mjs`, `scripts/mod-probe/run.sh`, `scripts/mod-probe/run.ps1`; a second probe mod `scripts/mod-probe-b/` (copy of the manifest, one `tool.call` hook).

- [ ] **Step 1:** In `mod-probe`, record per `tool.call`: `String(e.tool)`, whether `e.agentId` is set, and the order index relative to `mod-probe-b` (each mod appends its name to a shared list in `$.state` or a file under `$.plugin.root`).
- [ ] **Step 2:** On `tool.call` for `Agent`, call `next({ ...e, input: { ...e.input, prompt: e.input.prompt + '\n[probe-marker]' } })`; the subagent's first `Read` records whether its prompt contained `[probe-marker]` (read the subagent transcript path from `$.session.info()` or have the prompt ask the subagent to echo the last line).
- [ ] **Step 3:** In the probes block, time `$.vcs.status` on the checkout 5 times; record whether the debug log shows a `git` process for it (`process.run` lines under the engine).
- [ ] **Step 4:** Change the prompt to also dispatch one subagent that reads `README.md`. Run `scripts/mod-probe/run.sh` with both `--plugin-dir`s.
- [ ] **Step 5:** Record: subagent calls reach `tool.call` (yes/no), the rewrite reaches the subagent (yes/no), `$.vcs.status` median and whether it starts `git`, and the order of the two mods (alphabetical, load order, or other). Commit probe changes and the spec result together.

---

## Phase 1 — codescout-companion

### Task 1: The `io` port and its two implementations

**Files:**
- Create: `codescout-companion/hooks/core/io.mjs` (JSDoc typedef `Io` only, plus pure path helpers)
- Create: `codescout-companion/hooks/io-node.mjs`
- Create: `codescout-companion/hooks/io-mod.mjs`
- Test: `codescout-companion/hooks/io.test.mjs`, `tests/test-core-purity.sh`

**Interfaces:**
- Produces, `core/io.mjs`:
  - `/** @typedef {{ read(p:string):Promise<string|null>, write(p:string,t:string):Promise<void>, exists(p:string):Promise<boolean>, stat(p:string):Promise<{kind:'file'|'dir'|'other',mtimeMs:number,size:number}|null>, realpath(p:string):Promise<string>, list(p:string):Promise<string[]>, remove(p:string):Promise<void>, ancestor(name:string, of:string):Promise<{dir:string, content:string|null}|null>, run(argv:string[], opts?:{cwd?:string, timeoutMs?:number}):Promise<{exitCode:number,stdout:string,stderr:string}|null>, env(name:string):string|undefined, home:string, platform:'linux'|'darwin'|'win32', sha256(t:string):Promise<string> }} Io */`
  - `join(...parts: string[]): string`, `dirname(p: string): string`, `basename(p: string): string`, `isAbsolute(p: string): boolean`, `relative(from: string, to: string): string`, `normalize(p: string): string` — POSIX and Windows separators both accepted, output uses the input's separator.
- Produces: `nodeIo(): Io` in `io-node.mjs`; `modIo($: any): Promise<Io>` in `io-mod.mjs` (reads its env snapshot once; `$.env.get` takes literal names, so the names are an explicit list: `HOME`, `USERPROFILE`, `CLAUDE_CONFIG_DIR`, `CS_COMPANION_HOST_ARMED` and every other name a core reads — Task 2–6 add theirs to this list).
- `ancestor(name, of)`: the nearest directory at or above `of` that holds an entry `name` (file or directory), with the file's text when it is a file. `io-mod` uses `$.fs.ancestors({ names: [name], of })`; `io-node` walks up with `existsSync`. `realpath` uses `$.fs.stat(p, { resolve: true }).realPath` in the mod.
- `run` resolves `null` when the process cannot start. `read` resolves `null` when the file is missing or unreadable.

- [ ] **Step 1: Write the failing tests.** `io.test.mjs` (node:test): for `nodeIo()` in a temp dir — `read` of a missing file is `null`; `write` creates parent dirs; `ancestor('.git', <deep subdir>)` returns the repo dir and `content: null` for a `.git` directory, and the file text for a `.git` file; `run(['node','-e','process.stdout.write("x")'])` gives `{exitCode:0, stdout:'x'}`; `run(['no-such-binary-xyz'])` is `null`; `sha256('abc')` is `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`. Path helpers: `join('C:\\a','b')` is `C:\\a\\b`, `join('/a','b')` is `/a/b`, `dirname('C:\\a\\b')` is `C:\\a`, `isAbsolute('C:\\x')` and `isAbsolute('/x')` are true.
  `tests/test-core-purity.sh`: fails when any `codescout-companion/hooks/core/*.mjs` matches `^\s*import\s.*['"]node:|require\(|import\(`; passes on an empty `core/` with one pure file.
- [ ] **Step 2:** Run `node --test codescout-companion/hooks/io.test.mjs` and `bash tests/test-core-purity.sh`. Expected: FAIL (modules missing).
- [ ] **Step 3:** Implement `core/io.mjs`, `io-node.mjs`, `io-mod.mjs` as specified.
- [ ] **Step 4:** Run both again. Expected: PASS. Run `bash tests/test-core-purity.sh` with a temporary `import 'node:fs'` line added to `core/io.mjs`: expected FAIL; remove the line.
- [ ] **Step 5:** Commit `feat(companion): io port for the hook cores, Node and mod implementations`.

### Task 2: Shared core helpers out of `lib.mjs`

**Files:**
- Create: `codescout-companion/hooks/core/lib-core.mjs`
- Modify: `codescout-companion/hooks/lib.mjs` (re-export or delegate, so existing importers keep working)
- Test: `codescout-companion/hooks/core/lib-core.test.mjs`

**Interfaces:**
- Consumes: `Io` (Task 1).
- Produces (all `async`, all take `io` last): `resolveProjectRoot(cwd: string, io: Io): Promise<string>` (nearest ancestor with `.git` or `.codescout/project.toml`, else `cwd` — same rule as today's `lib.resolveProjectRoot`); `gitLayout(cwd: string, io: Io): Promise<{ topLevel: string, gitDir: string, commonDir: string, isLinkedWorktree: boolean } | null>` (from the `.git` ancestor: a directory → `gitDir = commonDir = <top>/.git`; a file `gitdir: <path>` → that `gitDir`, `commonDir` from `<gitDir>/commondir` resolved against `gitDir`; `null` outside a repository); `isCodescoutTool(name: string): boolean`, `isWriteOperation(input): boolean`, `inputPath(input): string | null` (moved unchanged, they are pure); `skillHintText(cwd, sessionId, topic, hint, io): Promise<string | null>`; `breakerFile(io): string`, `refreshLivenessStamp(io): Promise<void>`; `resolveCodescoutBinary(cwd, io): Promise<string | null>`; `detectFacts(cwd, io): Promise<{ HAS_CODESCOUT: 'true'|'false', BLOCK_READS: 'true'|'false' }>` (today's `detectFor` logic over `io`).
- `gitLayout` replaces `git rev-parse --is-inside-work-tree | --git-dir | --git-common-dir | --show-toplevel` with file reads: no process.

- [ ] **Step 1: Write the failing tests** in `lib-core.test.mjs` with `nodeIo()` over temp fixtures: `resolveProjectRoot` from `<repo>/a/b` is `<repo>`; from a dir with only `.codescout/project.toml` is that dir; from a bare temp dir is that dir. `gitLayout` on a `git init` repo equals the four values `git rev-parse` prints there (compute them in the test with `child_process` and compare); on a `git worktree add` worktree, `isLinkedWorktree` is true and `commonDir` equals `git rev-parse --git-common-dir` made absolute; outside a repo it is `null`. Each moved pure function keeps its existing cases (copy the cases from the tests that cover them today).
- [ ] **Step 2:** Run `node --test codescout-companion/hooks/core/lib-core.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Implement `core/lib-core.mjs`; make `lib.mjs` call it with `nodeIo()` for the functions that keep a sync signature today, so current hooks stay unchanged until their own task.
- [ ] **Step 4:** Run the test, `bash tests/test-core-purity.sh`, and `./tests/run-all.sh`. Expected: all PASS.
- [ ] **Step 5:** Commit `refactor(companion): pure core helpers over the io port; gitLayout reads .git in place of git rev-parse`.

### Task 3: Edit-guard cores

**Files:**
- Create: `codescout-companion/hooks/core/edit-guards.mjs`
- Modify: `worktree-write-guard.mjs`, `constitution-guard.mjs`, `pre-edit-dirty-check.mjs`, `principal-stamp.mjs`, `pre-edit-hint.mjs`, `pre-edit-guards.mjs` (entries call the cores with `nodeIo()`)
- Test: `codescout-companion/hooks/core/edit-guards.test.mjs`, existing `tests/test-edit-guards-merged.sh` and each guard's existing suite

**Interfaces:**
- Consumes: Task 1 `Io`, Task 2 helpers.
- Produces: `editGuards(input: HookInput, io: Io, facts: { HAS_CODESCOUT: string, BLOCK_READS: string }): Promise<{ deny?: string, context?: string, updatedInput?: object }>` — the merge `pre-edit-guards.mjs` does today (deny reasons joined with `\n\n`, contexts joined, `updatedInput` from principal-stamp, `pre-edit-hint` only for `mcp__codescout__edit_code`). `HookInput` = `{ tool_name, tool_input, session_id, cwd, agent_id?, hook_event_name }`.
- The five per-check functions keep their names (`worktreeWriteDenyReason`, `constitutionDenyReason`, `dirtyCheckContext`, `principalStampInput`, `preEditHintContext`), become `async`, take `io` as their last parameter and live in `core/edit-guards.mjs`.
- `worktreeWriteDenyReason` uses `gitLayout` (no process).
- `constitutionDenyReason` starts the codescout binary only when the project has a constitution: the check first tests for the constitution files `codescout constitution-check` reads (find their path in the codescout CLI source or by `strace -f -e trace=openat` on one run) with `io.exists`, and returns `null` when none exists.
- `dirtyCheckContext` keeps `io.run(['git','status','--porcelain','--',path])` unless Task 0.3 measured `$.vcs.status` as process-free; then the mod passes a `vcsStatus` function and the core uses it. Record the choice in the commit message.

- [ ] **Step 1: Write the failing tests** in `edit-guards.test.mjs`: one case per row of today's `tests/test-edit-guards-merged.sh` (same payloads, same expected deny/context/updatedInput, byte for byte) run through `editGuards(..., nodeIo(), facts)`. Add: a linked worktree whose `.git` is a FILE and a cwd two levels below the top gives the same `worktreeWriteDenyReason` as a run with real `git rev-parse` (Review Focus 5); a payload with Windows paths (`C:\\repo\\src\\a.rs`, `cwd: 'C:\\repo'`) through a stub `Io` whose `ancestor` answers from a map gives the same decision as the POSIX twin (Review Focus 4); `constitutionDenyReason` with no constitution file calls `io.run` zero times (stub `Io` counts calls).
- [ ] **Step 2:** Run `node --test codescout-companion/hooks/core/edit-guards.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Move the logic into `core/edit-guards.mjs`; the five command-hook files and `pre-edit-guards.mjs` become entries: read input, compute `facts` with `detectFacts(cwd, nodeIo())`, call the core, emit.
- [ ] **Step 4:** Run the new test, the guards' existing suites (`tests/test-edit-guards-merged.sh` and the per-guard suites listed in `tests/run-all.sh`), `bash tests/test-core-purity.sh`. Expected: PASS.
- [ ] **Step 5:** Commit `refactor(companion): edit-guard cores over io; worktree check reads .git, constitution check starts codescout only with a constitution`.

### Task 4: `pre-tool-guard` core

**Files:**
- Create: `codescout-companion/hooks/core/pre-tool.mjs`; move `guard-rules.mjs` and the pure parts of `detect.mjs` (`SOURCE_EXT_PATTERN`) under `core/` (keep `hooks/guard-rules.mjs` and `hooks/detect.mjs` as re-exports until Task 10 removes the copy)
- Modify: `pre-tool-guard.mjs`, `git-worktree-guard.mjs`, `door-shell-guard.mjs`
- Test: `codescout-companion/hooks/core/pre-tool.test.mjs`, existing `tests/test-pre-tool-guard.sh`, `tests/test-bash-guards-merged.sh`

**Interfaces:**
- Produces: `preToolGuard(input: HookInput, io: Io, facts): Promise<{ deny?: string, context?: string }>` covering today's `pre-tool-guard.mjs` including the merged Bash guards (`worktreeDenyReason`, `doorDenyReason`, now `async` with `io` last, in `core/pre-tool.mjs`).
- `worktreeDenyReason` keeps its `git worktree list` process: it runs only when a Bash command matches the `git worktree` trigger (rare). Its `rev-parse --is-inside-work-tree` uses `gitLayout`.
- The temp-file and hash state `pre-tool-guard.mjs` writes today (`tmpdir`, `createHash`) goes through `io.write` and `io.sha256`; the temp directory comes from `io` (add `tmp: string` to `Io` in this task: `os.tmpdir()` in Node, `(await $.session.info()).scratchpad` or `$.plugin.root` subfolder in the mod — whichever Task 0.3 showed is writable).

- [ ] **Step 1: Write the failing tests:** every payload and expected output of `tests/test-pre-tool-guard.sh` and `tests/test-bash-guards-merged.sh`, through `preToolGuard(..., nodeIo(), facts)`; a subagent payload (`agent_id` set) with `BLOCK_READS: 'false'` keeps today's subagent behaviour (Review Focus 2).
- [ ] **Step 2:** Run `node --test codescout-companion/hooks/core/pre-tool.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Implement the core; `pre-tool-guard.mjs` becomes an entry.
- [ ] **Step 4:** Run the new test, `tests/test-pre-tool-guard.sh`, `tests/test-bash-guards-merged.sh`, `tests/test-core-purity.sh`. Expected: PASS (the counts those suites print today).
- [ ] **Step 5:** Commit `refactor(companion): pre-tool-guard core over io`.

### Task 5: `Agent` and PostToolUse cores

**Files:**
- Create: `codescout-companion/hooks/core/agent-hooks.mjs`, `codescout-companion/hooks/core/post-tool.mjs`
- Modify: `pre-task-hint.mjs`, `explore-inject.mjs`, `cs-post-tool.mjs`, `cs-liveness.mjs`, `cs-verified-relocate.mjs`, `suspicious-zero-hint.mjs`, `worktree-activate.mjs`, `cs-activate-project.mjs`
- Test: `core/agent-hooks.test.mjs`, `core/post-tool.test.mjs`, existing suites (`tests/test-post-tool-merged.sh`, `tests/test-explore-inject*.sh` and the others `run-all.sh` lists for these hooks)

**Interfaces:**
- Produces: `agentHooks(input: HookInput, io: Io, facts): Promise<{ context?: string, updatedInput?: object }>` (pre-task-hint context + explore-inject prompt rewrite); `postTool(input: HookInput & { tool_response: unknown }, io: Io, facts): Promise<{ context?: string }>` (cs-liveness, cs-verified-relocate, suspicious-zero-hint, cs-activate-project; worktree-activate for `EnterWorktree`).
- `explore-inject` uses `gitLayout` in place of its two `git rev-parse` calls (no process).
- `worktree-activate` keeps its `git worktree list` process (only on `EnterWorktree`, rare) and creates its symlink through a new `Io.symlink(target: string, path: string): Promise<void>` (Node: `symlinkSync`; mod: `io.run(['ln','-s',target,path])` on POSIX, `['cmd','/c','mklink','/J',path,target]` on Windows — record the VDI cost in the commit message).
- `relocateVerifiedAdvice(input, env)`: `env` comes from `io.env`.

- [ ] **Step 1: Write the failing tests:** every payload of the existing suites for these hooks, through the two cores with `nodeIo()`; `explore-inject` from a linked worktree gives the same rewritten prompt as with `git rev-parse` (Review Focus 5).
- [ ] **Step 2:** Run both new tests. Expected: FAIL.
- [ ] **Step 3:** Implement the cores; the command hooks become entries.
- [ ] **Step 4:** Run the new tests, the existing suites, `tests/test-core-purity.sh`. Expected: PASS.
- [ ] **Step 5:** Commit `refactor(companion): Agent and PostToolUse cores over io; explore-inject reads .git`.

### Task 6: Hot-path process audit

**Files:** Modify: `docs/superpowers/specs/2026-11-28-tool-call-mods-design.md` (`## Phase 0 results` gets a `### Hot-path processes` table)

- [ ] **Step 1:** Add a counting `Io` wrapper in a test (`core/hot-path.test.mjs`) that counts `run` calls, and run representative payloads through `editGuards`, `preToolGuard`, `agentHooks`, `postTool`: Edit of a source file in a repo without a constitution, Write in a linked worktree, Read of a source file, Bash `ls`, Bash `git worktree add x`, Agent dispatch, codescout `read_file` PostToolUse, `EnterWorktree`.
- [ ] **Step 2:** Assert zero `run` calls for every payload except `Bash git worktree add` (1–2), `EnterWorktree` (1–2), Edit with a constitution present (1), and `dirtyCheckContext` (1, unless Task 3 used `$.vcs.status`).
- [ ] **Step 3:** Write the table into the spec: payload, process count, VDI cost (201 ms per empty process, 401 ms per `git`, from `scripts/mod-probe`). If the dirty check stays a process, flag it for the operator in the table.
- [ ] **Step 4:** Commit test and spec: `test(companion): pin the hot-path process count of the cores`.

### Task 7: The companion's mod, with the redirect first

**Files:**
- Create: `codescout-companion/hooks/register.ts`, `codescout-companion/tests/companion-mod.test.ts`
- Move: `codescout-redirect/hooks/register.ts` logic → the top of `codescout-companion/hooks/register.ts`; `codescout-redirect/tests/codescout-redirect.test.ts` cases → `codescout-companion/tests/companion-mod.test.ts`
- Test: `tests/test-companion-mod.sh` (validate + `claude plugin test codescout-companion`)

**Interfaces:**
- Consumes: `modIo($)` (Task 1), `editGuards`, `preToolGuard`, `agentHooks`, `postTool` (Tasks 3–5).
- Produces: `register: Register`. Registration order, first outermost: the redirect's `tool.call` and `tool.describe` hooks (unchanged behaviour), then `tool.call` for `Grep|Glob|Read|Bash|Edit|Write` → `preToolGuard` (before the edit group, so a refused native Edit claims no dirty-check marker); `Edit|Write|mcp__codescout__.*` → `editGuards`; `Agent` → `agentHooks`; then the PostToolUse group (`await next(e)`, then `postTool`, then `{ ...r, context: [...(r.context ?? []), text] }`).
- `toHookInput(e, $): Promise<HookInput>` builds the classic input from the `tool.call` envelope: `tool_name: String(e.tool)`, `tool_input`: the envelope without its reserved keys (the arguments are flat on `e`), `permission_mode: 'auto'` (no stamp in the mod), `session_id: await $.session.id()`, `cwd: await $.session.cwd()`, `agent_id: e.agentId`.
- Mapping: `deny` → return `{ deny }` without `next`; `updatedInput` → `next({ ...e, ...updatedInput })`; `context` → appended to the result's `context`.
- `facts` in the mod: `HAS_CODESCOUT` is `'true'` when `$.tool.list()` holds a `mcp__codescout__` tool (as the redirect decides today); `BLOCK_READS` from `detectFacts` over `modIo`.

- [ ] **Step 1: Write the failing tests** in `companion-mod.test.ts` (`claude-code/testing`): every moved redirect case passes unchanged; Edit in a linked worktree outside it is denied with the same text as `editGuards` gives through `nodeIo()` (read the expected text from a shared fixture file `codescout-companion/hooks/core/fixtures/edit-guards.json` that Task 3's test also reads); a principal-stamp case rewrites the input; a codescout `read_file` call gets the cs-liveness/relocate context; a subagent call (`agentId: 'a1'`) with `block_reads: false` is still redirected (Review Focus 2); a hook that throws (stub a core to throw) lets the call go on.
- [ ] **Step 2:** Run `claude plugin test codescout-companion`. Expected: FAIL.
- [ ] **Step 3:** Implement `register.ts`. The live `hooks/hooks.json` gains `"modules"` only in Task 8 (the split), so the mod and the command hooks never both run. For this task, `tests/test-companion-mod.sh` copies `codescout-companion/` to a scratch folder, adds `"modules": ["./register.ts"]` to the copy's `hooks/hooks.json`, and runs `claude plugin validate` and `claude plugin test` on the copy.
- [ ] **Step 4:** Run `bash tests/test-companion-mod.sh`: on the scratch copy, `claude plugin validate` reports no error and every hook "with .catch", and `claude plugin test` passes. Expected: PASS.
- [ ] **Step 5:** Commit `feat(companion): the companion's mod runs the redirect and the tool guards on tool.call`.

### Task 8: The manifest split

**Files:**
- Create: `codescout-companion/.codex-plugin/plugin.json` (name, version, description as `.claude-plugin/plugin.json`, plus `"hooks": "./hooks/codex-hooks.json"`), `codescout-companion/hooks/codex-hooks.json` (today's `hooks/hooks.json`, unchanged, under `description` + `hooks`)
- Modify: `codescout-companion/hooks/hooks.json` (add `"modules": ["./register.ts"]`; remove the PreToolUse and PostToolUse command entries except `wake-on-job-end`), `scripts/check-versions.sh` (the `.codex-plugin` version must equal `.claude-plugin`'s), `scripts/sync-codex.py` / `scripts/lib-copy-plugin.sh` if they assume `hooks/hooks.json` for Codex
- Test: `tests/test-hooks-json-registration.sh` (rewrite), `tests/test-all-plugins-hooks-json-portable.sh` (also sweep `codex-hooks.json`), new `tests/test-manifest-split.sh`

**Interfaces:**
- Consumes: Task 7 `register.ts`; Task 0.2's recorded key format.

- [ ] **Step 1: Write the failing tests** in `tests/test-manifest-split.sh`: `codex-hooks.json` has only the keys `description`/`hooks` and only `type: "command"`; every command entry of `hooks.json` appears in `codex-hooks.json` with the same event, matcher and command; `hooks.json` has `modules` and no PreToolUse/PostToolUse command except `wake-on-job-end`; every tool matcher of `codex-hooks.json` maps to a `tool.call` registration in `register.ts` (grep the `{ tool: ... }` matchers); `.codex-plugin/plugin.json` version equals `.claude-plugin/plugin.json` version. Rewrite `tests/test-hooks-json-registration.sh` to assert today's matcher-to-hook contracts against `codex-hooks.json`.
- [ ] **Step 2:** Run the three suites. Expected: FAIL.
- [ ] **Step 3:** Create and modify the files.
- [ ] **Step 4:** Run the three suites, `./scripts/check-versions.sh`, and Task 0.2's `hooks/list` probe against the real `codescout-companion` folder under a scratch `CODEX_HOME`. Expected: PASS; `hooks/list` shows keys under `hooks/codex-hooks.json` and the same count of handlers as today. `tests/test-companion-mod.sh` now runs on the real folder (drop its scratch copy).
- [ ] **Step 5:** Commit `feat(companion): Codex reads .codex-plugin and codex-hooks.json; Claude Code runs the tool hooks in the mod`.

### Task 9: The mod-not-loaded warning

**Files:**
- Modify: `codescout-companion/hooks/register.ts` (write a marker), `codescout-companion/hooks/constitution-brief.mjs` or a new `hooks/mod-check.mjs` registered on UserPromptSubmit in `hooks.json` only (not in `codex-hooks.json`)
- Test: `tests/test-mod-check.sh`, a case in `companion-mod.test.ts`

**Interfaces:**
- The mod writes `<project root>/.codescout/companion-mod/<session_id>` on `session.start` and on the first `prompt.submit` (both reach a user-tier mod).
- The UserPromptSubmit command hook reads it. Missing → it emits once per session (a second marker `…/<session_id>.warned`) the context line and a `systemMessage` for the user: `codescout-companion: the tool guards are off in this session: its Claude Code mod did not load (an old Claude Code, mods not turned on, or a policy that skips plugin mods).` Present → no output.
- Prefer folding this into an existing UserPromptSubmit hook (`constitution-brief.mjs` or `wake-missed-jobs.mjs`) over a new entry, so UserPromptSubmit does not gain a process; state which one in the commit.

- [ ] **Step 1: Write the failing tests:** with no marker, the hook prints the line once and nothing on the second run; with the marker, nothing; the mod test asserts the marker exists after `session.start`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests and one real `claude -p` probe with the plugin loaded from `--plugin-dir` and with the mod removed from `hooks.json` in a scratch copy: the second run shows the line (Review Focus 1). Expected: PASS.
- [ ] **Step 5:** Commit `feat(companion): say so when the companion's mod did not load`.

### Task 10: Retire `codescout-redirect`

**Files:**
- Delete: `codescout-redirect/`, `scripts/sync-codescout-redirect.sh`, `tests/test-codescout-redirect.sh`
- Modify: `.claude-plugin/marketplace.json` (remove the entry), `README.md`, `codescout-companion/README.md`, `.codescout/memories/architecture.md`, `CLAUDE.md` § Structure if it names the redirect, `hooks/guard-rules.mjs` re-export removed (Task 4 kept it)
- Test: a case in `companion-mod.test.ts`

**Interfaces:**
- The companion's mod detects a loaded `codescout-redirect` plugin (`$.plugin` list or the tool-describe advice already present in a native description) and then skips its own redirect hooks and says once, through `$.ui.toast` or the Task 9 channel: `codescout-redirect is installed beside codescout-companion; its redirect is now part of codescout-companion: uninstall codescout-redirect.` (Review Focus 3). If the API offers no way to see another plugin, the release notes carry the line and the test asserts nothing; record which in the commit.

- [ ] **Step 1: Write the failing test** for the detection (if the API allows it).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Delete and modify the files; grep the repository for `codescout-redirect` and fix every live reference (archives and trackers keep theirs).
- [ ] **Step 4:** Run `./tests/run-all.sh`, `claude plugin test codescout-companion`, `claude plugin validate codescout-companion`, `cd buddy && pytest`. Expected: all PASS.
- [ ] **Step 5:** Commit `refactor: retire codescout-redirect; its redirect lives in the companion's mod`.

### Task 11: Release and measure on the VDI

**Files:** Modify: `CHANGELOG.md` (the Codex re-approval line and the uninstall-redirect line), the spec's `## Phase 0 results` (a `### After Phase 1` table)

- [ ] **Step 1:** `CS_TEST_ALL=1 ./tests/run-all.sh`. Expected: all suites pass.
- [ ] **Step 2:** `NO_PUSH=1 ./scripts/release.sh codescout-companion minor`. Expected: every gate passes; the operator decides the push.
- [ ] **Step 3:** In Codex, approve the companion hooks again (`/hooks`), and check one PreToolUse deny still fires (a native `Read` of a source file).
- [ ] **Step 4:** On the VDI (operator): `scripts\mod-probe\run.ps1` on the released companion. Record PreToolUse/PostToolUse command-hook counts (expected: only `wake-on-job-end` for `run_command`) and the session's tool-call times in the spec.
- [ ] **Step 5:** Commit the spec and changelog: `docs: companion tool hooks run in the mod; VDI measurement after phase 1`.
