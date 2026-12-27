# Development Commands — buddy

Run all commands from `buddy/`.

## Tests

```bash
python3 -m pytest tests -q
for t in tests/test_hooks_*.sh; do bash "$t" || echo "FAILED $t"; done
```

No runner starts the four `tests/test_hooks_*.sh`: pytest does not collect them, and `tests/run-all.sh`, `release.sh` and CI do not name them. Run them yourself after a change to `hooks/` or `hook_entry.py`.

The `tests/*-eval/` directories are prompt evaluations that call a model. pytest does not run them.

## Run a hook by hand

Redirect `HOME`, `BUDDY_HOME` and `CLAUDE_CONFIG_DIR`. With your real `HOME`, `session-start` moves legacy `~/.claude*/buddy` data into `~/.buddy`, deletes the source, and deletes `~/.claude/buddy/state.json`. Use a throwaway project too, or the run overwrites `.buddy/.current_session_id` of your live session.

```bash
T=$(mktemp -d); mkdir -p "$T/home" "$T/proj/.git"
run() { env HOME="$T/home" BUDDY_HOME="$T/home/.buddy" CLAUDE_CONFIG_DIR="$T/home/.claude" node hooks/run.mjs "$1"; }
echo '{"cwd":"'"$T"'/proj","session_id":"hand-test","source":"startup"}' | run session-start
echo '{"cwd":"'"$T"'/proj","session_id":"hand-test","tool_name":"Edit"}' | run post-tool-use
cat "$T/proj/.buddy/hand-test/state.json"    # tool_call_count is 1
```

The exit code is always 0. Check the file, not the code.

## Run the statusline by hand

```bash
echo '{"session_id":"hand-test","cwd":"'"$T"'/proj","context_window":{"used_percentage":85}}' \
  | env HOME="$T/home" BUDDY_HOME="$T/home/.buddy" python3 scripts/statusline.py    # mood full-context
```

Without `session_id` and `cwd` it draws the default state and reports no error.
