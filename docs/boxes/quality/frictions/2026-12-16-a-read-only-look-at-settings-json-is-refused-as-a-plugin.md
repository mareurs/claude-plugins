---
kind: entry
status: inbox
title: A read-only look at settings.json is refused as a plugin write, with a fix an agent cannot call
created: 2026-12-16
entry_kind: friction
log:
- '2026-12-16 inbox created codescout:57ce0df8-2b93-4789-babf-e4f9d315294b'
status_since: 2026-12-16
---

Measured 2026-12-16 in codemode (CC 2.1.348). A native Bash call that names a Claude Code settings.json path is answered by the companion redirect through $.process.run, and the engine refuses it: "codescout-companion: $.process.run: a Claude Code settings file is not for plugins outside policy to write; read settings with $.settings.read". It happened three times in one session: two read-only greps and one python one-liner that only read the file. The refusal blames the plugin and talks of writing, while the agent asked only to read; the named fix ($.settings.read) is a mod API that an agent has no call for. Cost: three failed calls and a rewrite each time. The message is the engine's own (it is not in the companion source). Wish: the redirect names the agent-side way to read a settings key, or the refusal says it covers reads too.
