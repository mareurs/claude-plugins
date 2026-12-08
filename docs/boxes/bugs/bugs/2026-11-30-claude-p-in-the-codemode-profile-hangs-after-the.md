---
kind: entry
status: fixed
title: claude -p in the codemode profile hangs after the SessionStart hooks and never sends a request (with --mcp-config and --strict-mcp-config)
closed: 2026-12-08
created: 2026-11-30
entry_kind: bug
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
- '2026-12-08 open -> landed codescout:0dcf84b5-9d91-4e09-855f-19562aa8b25f'
- '2026-12-08 landed -> fixed codescout:0dcf84b5-9d91-4e09-855f-19562aa8b25f'
status_since: 2026-12-08
---

**Summary:** what is broken, and who is affected.

**Symptom:** the exact observed behavior, verbatim.

**Reproduction:** copy-pasteable steps, with the output of `git rev-parse HEAD`.

**Root cause:** the mechanism, with `path:line`. Add one line for what measured it.

**Evidence:** quoted output, with its source.

**Fix:** where the change lives. A workaround stays `mitigated`.

**Tests added:** the regression test and its `path:line`, or why there is none.

**Resume:** the next concrete action.

**Observed (2026-11-30, build 2.1.332):** `CLAUDE_CONFIG_DIR=~/.claude-codemode claude -p "<prompt>" --model haiku --strict-mcp-config --mcp-config <file> --allowedTools <one MCP tool>` ran from codescout run_command four times (stdout json, stream-json, with `< /dev/null`, with --debug-file); each was killed by `timeout` at 75 to 180 s. stream-json held only 12 `system` events (SessionStart hook_started and hook_response). The debug log shows the MCP server connected in 134 ms, the hooks finished at 00:30:52.65, then nothing but `[fs.watch probe] verdict: delivers` and idle polling until the timeout; no API request was sent, and shutdown logged `runHeadless: no result message returned from query`.

**Contrast:** on 2026-11-29/30 a plain `claude -p "Reply with the word ok." --model haiku` in the same profile answered (box codemode fact on claude -p). The difference (the MCP flags, --allowedTools, the cwd in a scratchpad, or something else) is not isolated.

**Contrast 2:** the same day, the same flags (`--strict-mcp-config --mcp-config <file> --allowedTools <tool>`, `< /dev/null`, stream-json, cwd the repository) with `CLAUDE_CONFIG_DIR=~/.claude` finished in 8 s, as did a plain prompt there. So the flags alone do not hang; the codemode profile (its plugins, mods or the Code Mode variable) is the suspect.

**Next step:** in ~/.claude-codemode, rerun the plain prompt from the repository cwd; then add one flag at a time.

**2026-12-08 rerun (repository cwd, run from a codescout run_command in a .claude-kat session):** `CLAUDE_CONFIG_DIR=$HOME/.claude-codemode timeout 120 claude -p "Reply with the word ok." --model haiku < /dev/null` with no MCP flag was killed by timeout (exit 124) and printed `Error: No messages returned from query`. So the plain prompt hangs now, which narrows the 2026-11-29/30 contrast: the MCP flags are not the cause. The run also printed "Code Mode (experimental) isn't available: it isn't offered yet through a gateway or proxy"; the calling environment may carry a proxy variable (not checked). Rerun from a clean environment done (2026-12-08, same session; `env -u` removed ANTHROPIC_BASE_URL and every CLAUDE_CODE_* / CLAUDECODE / CLAUDE_PROJECT_DIR variable, cwd the repository, prompt without MCP flags):
- `ANTHROPIC_BASE_URL` was set in the session, which explains the gateway warning; with it removed the warning changed to "claude -p and Agent SDK apps get it only when CLAUDE_CODE_EXPERIMENTAL_CODE_MODE is in the env block of --settings". The hang stayed (exit 124, `No messages returned from query`). So the proxy is not the cause.
- Control: the same command with `CLAUDE_CONFIG_DIR=$HOME/.claude-kat` answered `ok` (exit 0). The fault is in the codemode profile.
- `$HOME/.claude-codemode/settings.json` line 3 holds `CLAUDE_CODE_EXPERIMENTAL_CODE_MODE: "1"` in its env block: the first suspect.
- Override `--settings '{"env":{"CLAUDE_CODE_EXPERIMENTAL_CODE_MODE":"0"}}'` still hung. INCONCLUSIVE: not shown that --settings wins over the profile's own settings.json.
**ROOT CAUSE FOUND 2026-12-08 (bisection on a copy of the profile, real profile untouched; scratch copy deleted):**
- Without the CODE_MODE env line: still hangs, so it is not the variable. No plugins, no hooks, no dev-mods: `ok`. Hooks of settings.json alone: `ok`. Dev-mods alone: `ok`. All plugins: hang.
- Each of the 14 enabled plugins alone: only `session-bridge@sdd-misc-plugins` (0.8.0) hangs. Its cache dir is byte-identical to the one in .claude-kat (`diff -rq` empty), where it does not hang.
- The difference is the marker file `~/.claude-codemode/session-bridge-wake` (0 bytes, created 2026-11-30 02:18, the day this bug was filed). `session-bridge/hooks/run.sh watch` exits at once without it; with it, the hook runs `session-bridge watch` as `asyncRewake` with timeout 7200 (`session-bridge/hooks/hooks.json`, SessionStart). Same copy, marker present: exit 124; marker moved away: `ok`, exit 0. .claude-kat has no such marker.
- So `claude -p` in a profile that holds the wake marker never sends its request. Not measured: whether the watcher blocks the request or the print mode waits for the async hook.
**Fix direction:** (a) session-bridge: `run.sh watch` must exit at once in print mode (no TTY / headless), or the watcher must not hold a `-p` run; (b) workaround: remove the marker for headless runs. Not done: the marker is the operator's switch for the wake feature in that profile, so it stays until the operator decides.
**FIXED 2026-12-08, commit a945544c (option a):** `session-bridge/hooks/run.sh watch` exits 0 when `CLAUDE_CODE_ENTRYPOINT` is `sdk-cli`. Measured first: `claude -p` exports `sdk-cli`, the interactive session exports `cli`. Test: `tests/test-session-bridge-run-sh.sh` case (7), 23 pass; it failed (rc=2, watcher started) before the change, and the controls (entrypoint cli, unset) keep the watcher. Live: the original repro in ~/.claude-codemode, marker present, now answers `ok` (exit 0); the hook edit is live because hooks resolve through the working tree. Not covered: other headless entrypoints (for example the Agent SDK for TypeScript) are not named; add them when one is measured to hang. The marker stays in place.

## Closed

Verified 2026-12-08 from the installed profile: ~/.claude-codemode runs session-bridge 0.8.1 (release d5dc4ad3, fix a945544c, run.sh holds the sdk-cli guard), the wake marker is still present, and claude -p answers ok (exit 0).
