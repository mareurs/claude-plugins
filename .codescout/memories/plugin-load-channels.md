# Plugin load channels

## Plugin Install Path (directory-source gotcha)

A directory-source marketplace (this checkout) loads **in place**; every other install loads a versioned copy.

| What | Read from | An edit reaches |
|---|---|---|
| hooks and mods | repo working tree | the next hook call or reload |
| skills | repo working tree | a session that starts afterwards |
| anything, in Codex or from a git-source install | versioned copy | nobody until a release |

Do not tell a user of the published plugin that an edit is live.

Evidence: measured 2026-12-23 on Claude Code 2.1.357 (a skill text that only the tree held was served; a skill edited during a session did not appear in that session), and the docs page plugins/loading, "In-place and copied plugins", which names the next session start or `/reload-plugins` for an edit. `claude plugin list` prints `Read from: <source dir>` for a plugin that loads in place (checked 2026-12-27, 2.1.358). Not measured: commands, agents, newly added skills, a skill after `/reload-plugins`.

**The install record says nothing about what runs.** For a plugin that loads in place, `installPath` in `installed_plugins.json` still names the profile's own cache folder. That folder must exist and must be under the same profile: the `code-status` mod reads buddy from `<profile>/plugins/cache/`, and `check-profile-parity.sh` demands it. Repair it with `scripts/bump-cache.sh` and `scripts/repoint-install-records.sh`.

## Older versions

Claude Code 2.1.332 served skill and command text from the versioned cache while it printed the working tree as "Base directory"; its hooks already ran from the tree. `scripts/check-skill-skew.sh` compares the two, which today matters only for Codex and older builds.
