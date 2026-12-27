---
kind: entry
status: fixed-verified
title: 'Bash guard: a native Bash call answered ''This call is blocked'' although its heredoc had already written the file'
closed: 2026-12-27
created: 2026-12-26
entry_kind: friction
log:
- '2026-12-26 inbox created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 inbox -> fixed-verified codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
severity: med
status_since: 2026-12-27
---

**What happened (2026-12-25, about 23:50):** a native Bash call (a `cat > …/scratchpad/scripts/screen_typed.py <<'EOF'` heredoc of about 3.4 KB followed by a python run, `timeout` 400000 ms) came back as `This call is blocked because codescout offers a leaner path for shell work`, with the whole command echoed twice (about 7 KB of deny text). The next call, `create_file` on the same path, answered `file already exists … 3463 bytes, last modified 133s ago`: the "blocked" command had run at least its heredoc. Other Bash calls of the same session were redirected and ran normally. Not reproduced; whether the python part also ran is not known.

**Cost:** one retry through `create_file`, a refused overwrite, and doubt about what had executed.

**What would have named the fix:** a deny that is true (nothing ran), or an answer that says the command ran and why its output is missing. The echo of the full command twice is also about 7 KB the agent already has.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-25-bash-guard-a-native-bash-call-answered-this-call-is-blocked

## Closed

**Cause:** Claude Code answers for an MCP call that runs 120 s (or during which a message arrives) with the text 'MCP tool ... moved to the background', and the command goes on. The Bash redirect took that text for a refusal and passed the call to the guard, which says that nothing ran. The four false refusals in the transcripts since 2026-12-23 all came at 122 to 125 s.

**Fixed:** claude-plugins d053459c and 24ac8e85 (on main since 2026-12-27). The agent gets Claude Code's notice and 'The command still runs: do not start it again.' Seen live on 2.1.358 in an interactive session with the limit set to 5 s (CLAUDE_CODE_MCP_AUTO_BACKGROUND_MS): one run, no repeat, the result came as a notification. An open session has it after /reload-plugins.

The guard also names a command over 300 characters by its start, not twice in full.
