# Codex recordings, and a test that takes the way out a refusal names

Date: 2026-12-27. Size: medium, two parts that do not depend on each other. Approved for the operator (point 2 of "what is left with a large gain"). Follows `2026-12-26-recorded-hook-payloads-design.md`, which left both out.

## Intent

A host or a tool that changes must not turn a hook or a hook text of ours false in silence. The defects of 2026-12-25 to 27 have one cause: code or text supposes something that the host does not do, and the tests suppose the same.

## Part 1: what Codex sends, matches and accepts

**Measured on 0.180.0 with a scripted model on 127.0.0.1 (no login, no cost, about 10 seconds):**
- The model gets one tool, `exec`, which runs JavaScript; shell, `apply_patch` and MCP calls are made inside it. Each inner call sends its own PreToolUse and PostToolUse. `exec` itself sends none.
- `tool_name` is `Bash`, `apply_patch`, `mcp__codescout__<tool>`, `collaborationspawn_agent`, `collaborationwait_agent`. A matcher `Edit` or `Write` matches `apply_patch`. **A matcher `Agent` matches nothing**, so `explore-inject.mjs` never runs in Codex; nor do `Task`, `spawn_agent`, `Read`, `Grep`, `Glob` or `EnterWorktree`.
- `apply_patch` has `tool_input.command` (the patch) and no `file_path`.
- `tool_response` of Bash is a plain string with no exit code. A failed command sends PostToolUse; there was no PostToolUseFailure. `tool_response` of an MCP call is `{"content": [...]}`, not a list.
- A refused MCP call sends PreToolUse and PermissionRequest, and no PostToolUse.

**What is built**
1. `scripts/record-hook-payloads.py --codex`: runs `codex exec` against the scripted model in an isolated `CODEX_HOME` and `HOME`, and writes `tests/fixtures/codex-payloads/<case>.json` with the version. Cleaning, comparison and the notice are those of the Claude Code recorder; the Codex part is a module of its own beside it.
2. `matches.json`: for each matcher that a plugin of ours registers for Codex, the tool names for which Codex ran a hook with it. A test fails on a matcher with no name, unless it is on a short list with a reason.
3. `accepts.json`: for each output form that our Codex hooks print (deny, `updatedInput` with and without `allow`, `additionalContext` per event, a Stop that blocks), whether Codex acted on it, read from what the model or the MCP server got next. A test fails when a hook of ours prints a form that did not land.
4. The tests of the hooks that run in Codex start from these recordings.

**Defects this must show red before the fix:** the `Agent` matcher; the stamp without `allow` (fixed in 87fe1ca2: revert it to see the test fail).

**Approaches:** the scripted model (picked: free, exact, and it reaches a call at will; its cost is a second protocol to keep, about 40 lines); a paid model turn (needs the login file in the throwaway home, and the model picks the calls); the shapes logged from live threads (holds the operator's work).

## Part 2: the way out works

Five of the nine false hook texts told an agent to do something that then failed: a retry that is refused for ever, a `create_file` that refuses, a parameter that does not exist, a command that does not do what is said, a script at another path. So the thing to test is the way out, not the sentence.

**What is built**
1. One table of cases, each a payload that one refusal of ours answers. For each: run the guard, take the calls that the text names, run them for real (the `codescout` binary, in a throwaway repository), and send each of them through the guard again. Pass: the call does what the refusal says it does, and is not refused.
2. A count that closes the set: every place in `codescout-companion/hooks/core/` and `sdd/hooks/` that builds a refusal is reached by a case, or is on a list with a reason. A new refusal without a case fails.
3. A refusal with no way out must say so. A reason that is not needed for the next step is cut, not tested: a sentence that is not there cannot go stale.

**Defects this must show red:** texts 1, 4 and 8 of `quality/bugs/2026-12-26-codescout-companion-hooks-nine-deny-and-advice-texts-say`, put back one at a time.

## Limits

- The Codex tool surface depends on the model. The recording names its model; it uses the one that the operator's Codex runs by default.
- Not covered: agy, OpenCode, Windows; claims in skills and tool descriptions that no refusal carries (their calls are checked by `check-codescout-surface.py` and `test-skill-call-legality.sh`).
- A changed matcher or command in `codex-hooks.json` makes Codex ask for trust again after the next release. Change a group in place: Codex keys the saved state by position.
