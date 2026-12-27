---
description: Diagnose the buddy plugin - session state, identity, mood signals and hook health, as a plain-text block. Read-only.
disable-model-invocation: true
---

You are diagnosing the buddy plugin. Buddy's plugin root is `${CLAUDE_PLUGIN_ROOT}`; if that is still an unexpanded `${...}` placeholder, use the folder that contains `.codex-plugin/`, walking up from this skill's file. Do the following steps:

1. Resolve current session: put the plugin root on `sys.path`, take `project_root = scripts.buddy_paths.resolve_project_root(None)`, and call `scripts.state.resolve_session_id_for_command(project_root, os.getppid())`. If `None`, report "no active buddy session in this project root" and stop.
2. Read `<project_root>/.buddy/<sid>/state.json` (may not exist on a fresh session — report that and move on).
3. Read `${BUDDY_HOME:-~/.buddy}/identity.json` (may not exist until first `/buddy:check`).
4. Report back as a compact diagnostic block containing:

- **Identity:** form, name, hatched (yes/no)
- **Mood:** mood and suggested specialist. `python3 -c "import json,sys,time; from scripts.buddha import derive_mood; print(derive_mood(json.load(open(sys.argv[1]))['signals'], int(time.time()), time.localtime().tm_hour))" <state.json>`, run in the plugin root, prints the mood and the suggested specialist.
- **Signals:** last_edit_ts, last_commit_ts, session_start_ts, prompt_count, tool_call_count, last_test_result, idle_ts, recent_errors count
- **Hook health:** check that `<project_root>/.buddy/<sid>/state.json` exists and was updated within the last 5 minutes (if not, warn that hooks may not be firing)

Format as a plain text block — this is for debugging, not user-facing prose. Do not roleplay as the bodhisattva. Do not summon specialists.
