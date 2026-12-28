---
kind: entry
status: taken
title: 'Codex: with codescout only in Claude Code the guards refuse native tools for codescout tools that the session does not have'
claimed_by: a703132e-7c6c-4bb0-a792-a09ab1016d6e
created: 2026-12-28
entry_kind: bug
log:
- '2026-12-28 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-28 open -> taken codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-28 edited:claimed_by codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: low
status_since: 2026-12-28
---

**Seen (run 2026-12-27, entry [[2026-12-27-codex-detect-mjs-reads-no-config-toml-so-for-a-user-with]]):** with codescout in `.claude.json`, `pre-tool-guard.mjs` denies a native `apply_patch` of a Codex session. The detectors read the files of Claude Code in a Codex session too, after `config.toml`.

**Effect:** a user with codescout in Claude Code only gets, in Codex, refusals that name tools Codex does not have. The redirect circuit breaker limits it. Not seen at a real user.

**Fix, not started:** in a Codex session trust the configuration of Codex alone. First decide what a server of a Codex plugin or of a project `.codex/config.toml` is, because `config.toml` does not name it.
