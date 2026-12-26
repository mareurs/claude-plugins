---
kind: entry
status: inbox
title: 'Bash guard: a native Bash call answered ''This call is blocked'' although its heredoc had already written the file'
created: 2026-12-26
entry_kind: friction
log:
- '2026-12-26 inbox created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: med
status_since: 2026-12-26
---

**What happened (2026-12-25, about 23:50):** a native Bash call (a `cat > …/scratchpad/scripts/screen_typed.py <<'EOF'` heredoc of about 3.4 KB followed by a python run, `timeout` 400000 ms) came back as `This call is blocked because codescout offers a leaner path for shell work`, with the whole command echoed twice (about 7 KB of deny text). The next call, `create_file` on the same path, answered `file already exists … 3463 bytes, last modified 133s ago`: the "blocked" command had run at least its heredoc. Other Bash calls of the same session were redirected and ran normally. Not reproduced; whether the python part also ran is not known.

**Cost:** one retry through `create_file`, a refused overwrite, and doubt about what had executed.

**What would have named the fix:** a deny that is true (nothing ran), or an answer that says the command ran and why its output is missing. The echo of the full command twice is also about 7 KB the agent already has.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-25-bash-guard-a-native-bash-call-answered-this-call-is-blocked
