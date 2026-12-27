# Gotchas — buddy

More buddy traps (subagent detection, the lag of the skill ledger, PyYAML) are in the root topic `gotchas`: `memory(action="read", topic="gotchas")` without `project_id`.

## A broken hook looks healthy

`run.mjs` and `hook_dispatch.py` exit 0 on every path, also for a syntax error or a failed import. The only sign is that `.buddy/<session_id>/state.json` does not change. After you edit a hook, run it by hand (topic `development-commands`) or use `/buddy:status`, which reports a `state.json` older than 5 minutes.

## `context_pct` in `state.json` is always 0

Hook payloads do not carry the context size. Only `statusline.py` knows it, from its own stdin, and it does not save it. So the statusline can show `full-context` while `/buddy:check`, `/buddy:status` and any other reader of `state.json` derive a different mood. Do not quote `context_pct` from the file.

## `last_edit_ts` does not see codescout edits

`handle_post_tool_use` sets it for `Edit`, `Write` and `NotebookEdit` only. In a session that edits through codescout it stays at 0. No mood reads it.

## The plugin does not turn the statusline on

An installed plugin gets its hooks at once, but the statusline needs a `statusLine` entry in the `settings.json` of each profile. `/buddy:install` writes it.
