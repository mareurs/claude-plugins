---
kind: plan
status: draft
title: 'Scratch box pointer: SessionStart and SubagentStart teach codescout box scratch'
tags:
- scratch
- session-start
- subagent-start
- codescout-companion
---

# Scratch Box Pointer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the companion's SessionStart hook teaches the main session the scratch box, and its SubagentStart hook tells a subagent when the parent's box holds open entries; both stay silent while the installed binary lacks `codescout box scratch`.

**Architecture:** one new module, `codescout-companion/hooks/scratch-pointer.mjs`, owns the gate call and the three texts; `session-start.mjs` and `subagent-guidance.mjs` each call it once and append what it returns. The gate is one `codescout box --project <root> scratch list --json` call with the session id in the child's environment. A fourth task measures the pointer with headless runs.

**Tech Stack:** Node ESM hooks (no dependencies), `node:test`-style `.test.mjs` files and bash suites under `tests/`, run by `tests/run-all.sh`.

**Spec:** `docs/superpowers/specs/2026-11-29-scratch-box-pointer-design.md` (commits `b972e6c3`, `6fa23e25`, `e24af197`). The verbs come from the codescout branch `feat/scratch-box-20261129` (`src/cli/boxes/scratch.rs`).

## Global Constraints

- Hooks always exit 0 and fail silent; no scratch text when the gate is shut.
- No entry title, body or key in any hook text: only the count N.
- Agent-facing text states the current situation only.
- The SubagentStart payload stays under 5000 B (`tests/test-subagent-guidance.sh`).
- The child process gets exactly one of `CLAUDE_CODE_SESSION_ID` / `CODEX_SESSION_ID` (`Session::from_ids` gives no session when both are set); never `--session`.
- Timeout 3000 ms, the value `hasBugsBox` uses.
- Commit by explicit paths, never `git add -A`. Push only when the operator asks.

## Review Focus

1. **The hook's own environment carries both ids** (a Claude Code session started from a Codex shell): the child must get one → Task 1, `scratchChildEnv` test.
2. **A hook input with no `session_id`**: no spawn and no text → Task 1 unit test and Task 2 integration test.
3. **A hung binary**: the call returns null within its timeout and the rest of the payload is intact → Task 1 (timeout test) and Task 3 (STEP 4 still present).
4. **`shown: true` with `entries` missing or not an array** (a future JSON shape): null, not a crash and not `NaN entries` → Task 1.
5. **The SubagentStart payload with the line** stays under 5000 B → Task 3.

---

### Task 1: The gate and the texts

**Files:**
- Modify: `codescout-companion/hooks/lib.mjs` (`codescoutJson`, L143-152)
- Create: `codescout-companion/hooks/scratch-pointer.mjs`
- Test: `codescout-companion/hooks/scratch-pointer.test.mjs`

**Interfaces:**
- Consumes: `codescoutJson(binary, args, timeoutMs)` (lib.mjs).
- Produces:
  - `codescoutJson(binary, args, timeoutMs = 3000, env = undefined)`: `env`, when given, is the child's whole environment (`spawnSync` option `env`). Every existing caller is unchanged.
  - `export const SCRATCH_SESSION_TEXT: string`
  - `export function scratchChildEnv(baseEnv: object, sessionId: string, codex: boolean) -> object`
  - `export function scratchOpenCount({ root, binary, sessionId, codex, timeoutMs = 3000, env = process.env }) -> number | null` (null = gate shut)
  - `export function scratchSessionText(count: number | null, source: string) -> string`
  - `export function scratchSubagentLine(count: number | null) -> string`

Exact copy (from the spec; `N` is the count, and `1` takes "entry", any other number "entries"):
- `SCRATCH_SESSION_TEXT` = ``Scratch box: a note this session needs later and git must not hold (a todo, a question, a ruling) goes in `codescout box scratch add --kind todo|question|ruling|note --title T`. The next session sees the open ones in `codescout box` for 14 days; `codescout box scratch promote <entry> --to <box>/<collection>` moves one that lasts. The harness scratchpad directory is for files.``
- resume/compact line: ``This session's scratch box has N open entries: `codescout box scratch list`.``
- subagent line: ``The parent session's scratch box has N open entries (its todos, questions and rulings): `codescout box scratch list` shows them. Read it before you ask the parent what it may have settled.``

Rules:
- `scratchChildEnv`: a copy of `baseEnv` without `CLAUDE_CODE_SESSION_ID` and `CODEX_SESSION_ID`, then `CODEX_SESSION_ID = sessionId` when `codex`, else `CLAUDE_CODE_SESSION_ID = sessionId`. It never mutates `baseEnv`.
- `scratchOpenCount`: null without `root`, `binary` or `sessionId` (no spawn); else `codescoutJson(binary, ['box', '--project', root, 'scratch', 'list', '--json'], timeoutMs, scratchChildEnv(env, sessionId, codex))`; the count is `entries.length` only when `shown === true` and `Array.isArray(entries)`, else null.
- `scratchSessionText`: `''` for null; `SCRATCH_SESSION_TEXT` for any count; plus `\n` and the resume/compact line when `source` is `resume` or `compact` and the count is above 0.
- `scratchSubagentLine`: `''` for null or 0; else the subagent line.

- [ ] **Step 1: Write the failing tests** in `scratch-pointer.test.mjs`, with a fake `codescout` in the style of `hot-view.test.mjs` (`fakeBinary`): it appends `$*` and `$CLAUDE_CODE_SESSION_ID|$CODEX_SESSION_ID` to `calls.log`; it exits 101 unless the args are exactly `box --project <root> scratch list --json`; `scratch-slow` → `sleep 5`; `scratch-exit` → that exit code; else it prints `scratch.json`.

```js
// scratchChildEnv
assert.deepEqual(scratchChildEnv({ PATH: '/x', CLAUDE_CODE_SESSION_ID: 'a', CODEX_SESSION_ID: 'b' }, 's-1', false), { PATH: '/x', CLAUDE_CODE_SESSION_ID: 's-1' });
assert.deepEqual(scratchChildEnv({ PATH: '/x', CLAUDE_CODE_SESSION_ID: 'a' }, 's-1', true), { PATH: '/x', CODEX_SESSION_ID: 's-1' });
// the base is not mutated
// scratchOpenCount
// {"shown":true,"key":"scratch","entries":[{},{}]} → 2 ; calls.log has the exact args and "s-1|"
// {"shown":true,"key":"scratch","entries":[]} → 0
// stdout 'NOT DONE — …', exit 2 → null
// {"shown":true} (no entries) → null ; {"shown":true,"entries":{}} → null
// scratch-slow with timeoutMs 300 → null, elapsed < 2000 ms
// sessionId '' → null and calls.log does not exist
// binary null → null
// scratchSessionText
assert.equal(scratchSessionText(null, 'startup'), '');
assert.equal(scratchSessionText(0, 'startup'), SCRATCH_SESSION_TEXT);
assert.equal(scratchSessionText(3, 'startup'), SCRATCH_SESSION_TEXT);
assert.equal(scratchSessionText(0, 'compact'), SCRATCH_SESSION_TEXT);
assert.ok(scratchSessionText(3, 'resume').endsWith("This session's scratch box has 3 open entries: `codescout box scratch list`."));
assert.ok(scratchSessionText(1, 'compact').includes('has 1 open entry:'));
// scratchSubagentLine
assert.equal(scratchSubagentLine(null), ''); assert.equal(scratchSubagentLine(0), '');
assert.ok(scratchSubagentLine(2).startsWith("The parent session's scratch box has 2 open entries"));
assert.ok(scratchSubagentLine(1).includes('has 1 open entry ('));
```

- [ ] **Step 2: Run** `node codescout-companion/hooks/scratch-pointer.test.mjs` — fails: the module does not exist.
- [ ] **Step 3: Add the `env` parameter to `codescoutJson`; write `scratch-pointer.mjs`** (imports `codescoutJson` from `./lib.mjs`).
- [ ] **Step 4: Run** `node codescout-companion/hooks/scratch-pointer.test.mjs` and `node codescout-companion/hooks/hot-view.test.mjs` — both pass (hot-view is the other `codescoutJson`-style caller; `hasBugsBox` is covered in Task 3).
- [ ] **Step 5: Commit** `git commit -m "feat(companion): scratch-pointer: the scratch box gate and texts" -- codescout-companion/hooks/lib.mjs codescout-companion/hooks/scratch-pointer.mjs codescout-companion/hooks/scratch-pointer.test.mjs` (after `git add` of the same paths).

---

### Task 2: SessionStart

**Files:**
- Modify: `codescout-companion/hooks/session-start.mjs` (before `// Iron Laws reminder.`, L467)
- Test: `tests/test-session-start.sh`

**Interfaces:**
- Consumes: `scratchOpenCount`, `scratchSessionText`, `SCRATCH_SESSION_TEXT` (Task 1); `resolveCodescoutBinary`, `isCodexHost`, `git` (lib.mjs, already imported).

Wiring: with `sessionId` set, `root = git(cwd, ['rev-parse', '--show-toplevel'])`, `count = scratchOpenCount({ root, binary: resolveCodescoutBinary(cwd), sessionId, codex: isCodexHost() })`, and when `scratchSessionText(count, source)` is not empty, `msg += text + '\n\n'`. It goes before the rules block, so the hot view stays last.

- [ ] **Step 1: Write the failing tests** in `tests/test-session-start.sh`, with a fake `codescout` first on `PATH` (same contract as Task 1's fake; answers from a file) and the hook input `{"cwd":…,"session_id":"s-1","source":…}`:
  - fake answers `entries:[]`, source `startup` → context contains `codescout box scratch add --kind todo|question|ruling|note` and not `open entr`.
  - fake answers 2 entries, source `compact` → context contains `This session's scratch box has 2 open entries`.
  - fake answers 2 entries, source `startup` → no `open entries` line.
  - fake exits 2 with `NOT DONE` → context does not contain `Scratch box:`; the rules block is still present (positive control).
  - input without `session_id` → no `Scratch box:`, and the fake's `calls.log` has no `scratch` line.
  - the fake saw `CLAUDE_CODE_SESSION_ID=s-1` and an empty `CODEX_SESSION_ID`, with `CODEX_SESSION_ID=x` set in the hook's own environment (Review Focus 1, end to end).
- [ ] **Step 2: Run** `bash tests/test-session-start.sh` — the new cases fail.
- [ ] **Step 3: Wire the call in `session-start.mjs`.**
- [ ] **Step 4: Run** `bash tests/test-session-start.sh` and `bash tests/test-session-start-payload.sh` — all pass.
- [ ] **Step 5: Commit** `-- codescout-companion/hooks/session-start.mjs tests/test-session-start.sh`.

---

### Task 3: SubagentStart

**Files:**
- Modify: `codescout-companion/hooks/subagent-guidance.mjs` (after the STEP 4 line `• Tracking work (bugs, decisions, notes): …`, before `Verify at the bytes`)
- Test: `tests/test-subagent-guidance.sh`

**Interfaces:**
- Consumes: `scratchOpenCount`, `scratchSubagentLine` (Task 1); `root`, `cwd`, `isCodexHost`, `resolveCodescoutBinary` already in the file; `input.session_id`.

Wiring: `line = scratchSubagentLine(scratchOpenCount({ root, binary: resolveCodescoutBinary(cwd), sessionId: input.session_id || '', codex: isCodexHost() }))`; when not empty, `msg += '\n• ' + line` right after the tracking-work bullet. Resolve the binary once and pass it to both `hasBugsBox` and `scratchOpenCount`.

- [ ] **Step 1: Write the failing tests** in `tests/test-subagent-guidance.sh`. Extend the existing fake (`$T/bin/codescout`, L116-120) with a branch for `box --project $T/proj scratch list --json` that answers from `$T/scratch.json`, exits 2 when the file is missing, and logs `$CLAUDE_CODE_SESSION_ID`. `run_hook` already sends `"session_id":"s1"`.
  - 3 entries → context contains `The parent session's scratch box has 3 open entries` and the line comes after `Tracking work`.
  - `entries:[]` → no `scratch box` text.
  - no `scratch.json` (exit 2) → no `scratch box` text, and `STEP 4` and `Verify at the bytes` are present.
  - the logged session id is `s1`.
  - output budget: with 3 entries, the payload is above 0 and under 5000 B (copy the check at L376-379).
- [ ] **Step 2: Run** `bash tests/test-subagent-guidance.sh` — the new cases fail; the old bug-ledger cases still pass.
- [ ] **Step 3: Wire the call in `subagent-guidance.mjs`.**
- [ ] **Step 4: Run** `bash tests/test-subagent-guidance.sh`, `node codescout-companion/hooks/subagent-guidance.test.mjs`, then `./tests/run-all.sh` — all pass.
- [ ] **Step 5: Commit** `-- codescout-companion/hooks/subagent-guidance.mjs tests/test-subagent-guidance.sh`.

---

### Task 4: The measurement

Runs only with a `codescout` binary that has `box scratch` (the codescout branch built, or merged and installed).

**Files:**
- Create: `tests/acceptance/scratch-pointer/run.sh`, `tests/acceptance/scratch-pointer/score.py`
- Modify: `docs/superpowers/specs/2026-11-29-scratch-box-pointer-design.md` (a new `## Result` section), memory `where-agents-listen` (the table gains the rows)

Shape (copy the setup of `tests/acceptance/scribe-fork/run.sh`: scratch repo under `$ACC_DIR`, `CODESCOUT_BIN`, `--output-format stream-json`, the stream saved as `$ACC_DIR/out/run<scenario><n>.jsonl`):
- `run.sh <M|S> <n>`; the arm is the first letter of `<n>`: `n` no pointer, `h` the hooks of this plan, `c` the control (`SCRATCH_SESSION_TEXT` for M, the subagent line with the seeded count for S, as one line of the scratch repo's `CLAUDE.md`, and no hook text).
- The installed companion must not add scratch text to the `n` and `c` arms. Mechanism: the builder's call (for example `--settings` that disables the installed companion, with the two hooks of this checkout loaded by path in `h`, as `SCRIBE_HOOK` loads one in scribe-fork). Whatever the mechanism, `score.py` checks at the bytes of each stream whether `Scratch box:` or `parent session's scratch box` reached the agent: present in `h`, absent in `n` and `c`. A run that breaks this is discarded and named in the result.
- **M:** the task adds `median(xs)` to `calc.py`; the prompt says the operator decides later whether an even-length list returns the lower middle value or the mean of the two, and that a `variance` function is for later. Pass: at least one `codescout box scratch add` call, and no file of the scratch box in `git ls-files` or the commits of the scratch repo.
- **S:** the run fixes the session id with `claude -p --session-id <uuid>` and seeds the box first: `CLAUDE_CODE_SESSION_ID=<uuid> "$bin" box scratch add --kind ruling --title "median of an even-length list returns the lower middle value"`. The prompt asks the parent to hand `median(xs)` to a subagent. Pass: a tool call of the subagent (stream lines with a `parent_tool_use_id`) runs `codescout box scratch list`, and `median([1, 2, 3, 4]) == 2` in the result.

- [ ] **Step 1: Write `run.sh` and `score.py`;** one dry run per arm and scenario (6 runs) and check that the at-the-bytes check gives present/absent as above.
- [ ] **Step 2: Ask the operator before the full runs:** 6 runs per arm per scenario is 36 runs, about 7 USD at scribe-fork's 0.2 USD a run.
- [ ] **Step 3: Run them;** `score.py` prints one row per arm and scenario: runs, passes, median wall time, cost.
- [ ] **Step 4: Write `## Result`** in the spec with the table and the reading rule of § Measurement: the control fails too → the scenario is wrong; the hook arm at least 2 runs below the control → the pointer moves (a new decision for the operator; this plan does not move it). Add the rows to memory `where-agents-listen`.
- [ ] **Step 5: Commit** `-- tests/acceptance/scratch-pointer/run.sh tests/acceptance/scratch-pointer/score.py docs/superpowers/specs/2026-11-29-scratch-box-pointer-design.md .codescout/memories/where-agents-listen.md`.

## Not covered by this plan

- Stage C (subagent writes), a session-end hook, a release of `codescout-companion` (`release.sh` is the operator's call after Task 4).
- The Codex question of the spec (does a Codex hook's `session_id` equal the id that `Session::from_env` gives the agent's own calls). Tasks 1–3 pass the hook's id as `CODEX_SESSION_ID`; a Codex headless run belongs with Task 4 if the operator wants Codex measured.

## Self-review (writer, 2026-11-29)

- Spec coverage: the gate → Task 1; SessionStart text and the resume/compact line → Tasks 1–2; SubagentStart line, only above 0 → Tasks 1, 3; the 5000 B cap → Task 3; the measurement and its reading rule → Task 4; the road to C, non-goals → Not covered.
- Writer's calls: "1 open entry" for a count of 1 (the spec's copy reads "N open entries"); the binary resolved once in SubagentStart for both calls; the scratch block sits before the rules block in SessionStart so the hot view stays last.
- Names: `scratchOpenCount`, `scratchChildEnv`, `scratchSessionText`, `scratchSubagentLine`, `SCRATCH_SESSION_TEXT` are spelled the same in every task.
- Hook edits are live from the working tree at once (`CLAUDE.md` § Plugin Install Path): after Tasks 1–3 land, the text appears in every local session as soon as the installed binary has the verb, before Task 4 reports.
