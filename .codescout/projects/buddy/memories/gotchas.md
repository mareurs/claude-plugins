# Gotchas — buddy

More buddy traps (subagent detection, the lag of the skill ledger, PyYAML) are in the root topic `gotchas`: `memory(action="read", topic="gotchas")` without `project_id`.

## A broken hook looks healthy

`run.mjs` and `hook_dispatch.py` exit 0 on every path, also for a syntax error or a failed import. The only sign is that `.buddy/<session_id>/state.json` does not change. After you edit a hook, run it by hand (topic `development-commands`) or use `/buddy:status`, which reports a `state.json` older than 5 minutes.

## A session that starts in a subdirectory has two state directories

Measured 2026-12-27 with the real hooks and `cwd` = `<repo>/sub`. The signal handlers resolve the project root and write `<repo>/.buddy/<sid>/`. The summon bootstrap (`summon_bootstrap.bootstrap`: `Path(cwd)`), the skill ledger and the statusline (`parse_stdin_session`) use the bare cwd, `<repo>/sub/.buddy/<sid>/`. So the statusline shows the summoned specialist but a mood from empty signals, and the specialist is missing from the root's state. If a mood or a specialist "is not recorded", look for a second `.buddy/` first.

## `context_pct` in `state.json` is always 0

Hook payloads do not carry the context size. Only `statusline.py` knows it, from its own stdin, and it does not save it. So the statusline can show `full-context` while `/buddy:check`, `/buddy:status` and any other reader of `state.json` derive a different mood. Do not quote `context_pct` from the file.

## `last_edit_ts` does not see codescout edits

`handle_post_tool_use` sets it for `Edit`, `Write` and `NotebookEdit` only. In a session that edits through codescout it stays at 0. No mood reads it.

## The plugin does not turn the statusline on

An installed plugin gets its hooks at once, but the statusline needs a `statusLine` entry in the `settings.json` of each profile. `/buddy:install` writes it.
