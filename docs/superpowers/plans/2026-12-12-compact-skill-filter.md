# Compact Skill Filter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Claude Code mod that stops non-codescout skill bodies from coming back after `/compact`.

**Architecture:** One `prompt.attachment` hook filters two attachment kinds: the engine's `invoked_skills` (allowlist by `Path:` line) and the superpowers `SessionStart` hook text (dropped only after a `session.compact`). A pure `decide` function holds the logic, so a unit test needs no engine.

**Tech Stack:** Claude Code mod API (`claude-code`, `claude-code/testing`), TypeScript, `claude plugin validate`, `claude plugin test`.

**Spec:** `docs/superpowers/specs/2026-12-12-compact-skill-filter-design.md`

## Global Constraints

- Mod folder: `/home/marius/.claude-kat/dev-mods/a67b9624-79ed-4039-a7ad-5cdbd4f454aa/compact-skill-filter/`, outside the repo. Nothing in the repo changes except the spec and this plan.
- Allowlist: `plugin:codescout-companion:` prefix and `plugin:buddy:codescout-pika`. One constant.
- On a parse failure (no `### Skill:` block in an `invoked_skills` text), return the text unchanged.
- The hook touches only `type` `invoked_skills` and `type` `hook_additional_context` with `origin.kind === 'hook'`, `origin.event === 'SessionStart'`, text starting `SessionStart hook additional context: <EXTREMELY_IMPORTANT>` and containing `You have superpowers`. Every other row goes to `next(e)` unchanged.
- No skill, no buddy file and no superpowers file is edited.
- Agent-facing text and comments in English.

## Review Focus

- A fresh `startup` or `clear` (no prior `session.compact`): the superpowers text must pass. Test pins it.
- Other `SessionStart` hook texts (codescout, buddy) share the type `hook_additional_context`: they must pass, also right after a compact.
- `invoked_skills` where every block is allowlisted: text returns equal to the input.
- `invoked_skills` where no block is allowlisted: result is `{ text: null }`.
- A compact with no superpowers text after it must not make a later `startup` text drop: the flag clears at the next `session.start`/`prompt.submit` (Task 2 decides which the engine fires; see its step 1).

---

### Task 1: Pure decision logic

**Files:**
- Create: `<mod>/.claude-plugin/plugin.json` (`name` `compact-skill-filter`, `version` `0.1.0`, one-line description)
- Create: `<mod>/hooks/hooks.json` (`{ "modules": ["./register.ts"] }`)
- Create: `<mod>/hooks/filter.ts`
- Test: `<mod>/hooks/filter.test.ts`

**Interfaces:**
- Produces, in `filter.ts`:
  - `export const ALLOW: readonly string[]` = `['plugin:codescout-companion:', 'plugin:buddy:codescout-pika']`
  - `export function filterInvokedSkills(text: string): string | null` — split at lines starting `### Skill:`; keep the header (text before the first block) and each block whose `Path:` line starts with an `ALLOW` entry; return `null` when blocks existed and none kept; return `text` unchanged when no block exists.
  - `export function isSuperpowersStart(text: string): boolean`
  - `export type Decision = { text: string | null } | undefined` (`undefined` = pass to `next(e)`)
  - `export function decide(e: { type: string; text: string; origin: { kind: string; event?: string } }, state: { compactPending: boolean }): Decision` — drops (`{ text: null }`) a superpowers start text only when `state.compactPending`; rewrites `invoked_skills` through `filterInvokedSkills`; else `undefined`.

- [ ] **Step 1: Write the failing tests** in `filter.test.ts` (import `test`, `expect` from `claude-code/testing`; the cases need no `$`). Use a synthetic text of three blocks (`codescout-companion:reconnaissance`, `superpowers:brainstorming`, `buddy:summon`) with the real header line `The following skills were invoked EARLIER in this session` and `---` separators. Cases: only the codescout block survives; all-allowlisted text equals input; none allowlisted gives `null`; no `### Skill:` text returns unchanged; `decide` drops the superpowers text with `compactPending: true`; passes it with `false`; passes a `SessionStart` buddy text with `true`; passes an unrelated type.
- [ ] **Step 2: Run** `claude plugin test /home/marius/.claude-kat/dev-mods/a67b9624-79ed-4039-a7ad-5cdbd4f454aa/compact-skill-filter`. Expected: FAIL, `filter` has no exports.
- [ ] **Step 3: Implement `filter.ts`** per the Interfaces block. If a relative import from the test or from `register.ts` is refused by the engine, put the same exports in `register.ts` and import from there.
- [ ] **Step 4: Run the same command.** Expected: all cases PASS.
- [ ] **Step 5: Run** `claude plugin validate <mod>`. Expected: passes (directory-submission warnings only).

### Task 2: Hook wiring and the compact flag

**Files:**
- Create: `<mod>/hooks/register.ts`
- Test: `<mod>/hooks/register.test.ts`

**Interfaces:**
- Consumes: `decide`, `Decision` from `./filter`.
- Produces: `export const register: Register` — keeps `let compactPending = false` in the module; `on('session.compact', ...)` sets it and returns `next(e)`; `on('prompt.attachment', ...)` calls `decide(e, { compactPending })`; a `{ text: null }` or rewritten text is returned as the decision, `undefined` goes to `next(e)`; after a dropped superpowers text the flag clears.

- [ ] **Step 1: Find the flag-clear event.** Grep `claude-code.d.ts` (path in the `plugin-authoring` skill) for `session.load` and `session.start`; run a probe line in the new mod that logs which of them fire after a `/compact` and after a `/clear`. Choose the one that fires on `/clear` and not on `/compact`; it resets `compactPending = false`. If none distinguishes them, clear the flag on the next `prompt.submit` that is not part of a compact turn, and say so in the spec.
- [ ] **Step 2: Write the failing test** `register.test.ts`: raise `session.compact` then a superpowers `hook_additional_context` row, expect `{ text: null }`; raise the row alone, expect it unchanged. If the kit cannot raise `prompt.attachment`, read `claude-code/testing` typings once and cover the wiring with `mock`; the logic is already pinned by Task 1.
- [ ] **Step 3: Run `claude plugin test <mod>`.** Expected: FAIL.
- [ ] **Step 4: Implement `register.ts`** per the Interfaces block, with the clear event from step 1.
- [ ] **Step 5: Run `claude plugin test <mod>` and `claude plugin validate <mod>`.** Expected: PASS, validation passes.

### Task 3: Live check and probe retirement

**Files:**
- Delete (after the check): `/home/marius/.claude-kat/dev-mods/a67b9624-79ed-4039-a7ad-5cdbd4f454aa/compact-skill-probe/`

- [ ] **Step 1: Ask the operator to run `/compact`** in a session that loaded `superpowers:brainstorming` and `buddy:summon`. Add one temporary log line to `register.ts` that writes the decision per attachment to the scratchpad.
- [ ] **Step 2: Read the log and the next turn's context.** Expected: `invoked_skills` is absent or holds codescout skills only; the `using-superpowers` text is absent; the buddy reload notice and the codescout hook text are present.
- [ ] **Step 3: Run `/clear` once.** Expected: `using-superpowers` text is present at the start of the fresh session.
- [ ] **Step 4: Remove the temporary log line and delete the probe folder.** Both are the operator's own dev files; confirm the folder path in the reply.
- [ ] **Step 5: Commit nothing in the mod folder** (outside the repo). Add the result line to the spec under a `Result` heading, then `git add` the spec by path and commit.
