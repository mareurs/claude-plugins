# Plugin load channels

## Plugin Install Path (directory-source gotcha)

Current state (measured 2026-12-23, Claude Code 2.1.357): a directory-source marketplace loads **in place**.

| what | read from | an edit reaches |
|---|---|---|
| hooks and mods | repo working tree | the next hook call or reload |
| skills | repo working tree | a session that starts afterwards |
| anything, in Codex or from a git-source install | versioned copy | nobody until a release |

Measurements:
- A profile whose record pointed at its cache was served skill text that only the tree held (`codescout-companion:box-layout`).
- A skill edit committed during a session did not appear in that session's later invocation of the skill.
- A throwaway local-path marketplace: `claude plugin install` and `update` wrote the cache path into `installPath`, and `claude plugin list` printed `Read from: <source dir>`.
- Official docs, plugins/loading, "In-place and copied plugins".

Not measured: commands, agents, newly added skills, `/reload-plugins`, and the version where this changed.

`installPath` stays the profile's own cache dir. The `code-status` mod reads buddy from `<profile>/plugins/cache/`, and `check-profile-parity.sh` demands it. Repair with `scripts/bump-cache.sh` and `scripts/repoint-install-records.sh`.

## Older versions

Claude Code 2.1.332 served skill and command text from the versioned cache while it printed the working tree as "Base directory" (measured 2026-09-01 and 2026-11-25; `scripts/check-skill-skew.sh` compares the two). Hooks resolved to the tree then too, through `CLAUDE_PLUGIN_ROOT`.
