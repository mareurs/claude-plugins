---
kind: entry
status: done
title: 'hook-mod design: a zero from grep with guessed phrasings was taken as proof that no source answers; semantic_search found two leads in one call'
closed: 2026-12-24
created: 2026-11-28
entry_kind: friction
log:
- '2026-11-28 open created codescout:9cdd7e7e-6106-4e24-ae0b-afe592be19bb'
- '2026-12-24 open -> done codescout:f89fb351-d513-4860-a36f-08913d1233cd'
status_since: 2026-12-24
---

**What happened:** the question was by meaning ("how does Codex read a plugin's hooks.json, and which handler fields does it accept?"). I ran one grep with guessed phrasings (`Codex (reads|loads|parses).{0,40}hooks\.json` and two others), got zero, and wrote "no source in the repo answers", although the tool said the zero describes what was searched, not the pattern. I then started an empirical Codex probe. The operator stopped me and asked why I did not use semantic_search.

**What I did:** ran semantic_search with the question in plain words. One call returned `buddy/docs/manifest-format-notes.md` (plugin.json `hooks` may name another file: a Claude Code-only hooks file is possible) and `docs/trackers/guard-hardening-session-log.md`, which cites a local Codex source checkout at `~/work/claude/codex/codex-rs/`, where the hooks.json parser can be read instead of probed.

**Worth keeping:** for a question about meaning, start with semantic_search and the memory topics; a grep zero is evidence only when the pattern would match any wording of the answer. The cause was not the tool: I had decided the answer would come from an experiment and used the search as a formality.

## Closed

Learned: the search tips and the navigation strategy send a question about meaning to search_by_description first.

Evidence: .codescout/system-prompt.md
