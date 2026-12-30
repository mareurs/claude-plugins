# Development Commands

The test commands are in the repo `CLAUDE.md` § Testing. In a fresh worktree run `(cd codescout-companion && npm ci)` first: the background-wake and codex suites need `ws`.

## Manual Hook Testing

Work in a throwaway project and redirect the state directories. A hand run with a `session_id` from inside a live session stamps that session's codescout server with the id you gave, and every later `codescout box scratch` call of the session then writes into a box that does not exist.

```bash
# Hooks are node (.mjs), not bash: pipe the event JSON on stdin
T=$(mktemp -d); mkdir -p "$T/proj/.codescout"; echo '[project]' > "$T/proj/.codescout/project.toml"
run() { XDG_STATE_HOME="$T/state" CODESCOUT_RESIDENT_ROOT="$T/resident" node "codescout-companion/hooks/$1"; }
echo '{"cwd":"'"$T"'/proj","session_id":"hand-test","source":"startup","hook_event_name":"SessionStart"}' \
  | run session-start.mjs

echo '{"cwd":"'"$T"'/proj","tool_name":"Read","tool_input":{"file_path":"/src/foo.rs"}}' \
  | run pre-tool-guard.mjs
```

An empty answer can mean that detection found no codescout server, or that a `.claude/codescout-companion.json` opts out. A test must not depend on your own config: give the fixture project a `.mcp.json` whose command contains `codescout`, and export `CS_COMPANION_IGNORE_PROJECT_CONFIG=1` (example: `pre-tool-guard.test.sh`).

## Installing Plugins

```
/plugin marketplace add mareurs/claude-plugins
/plugin install codescout-companion@sdd-misc-plugins
```

**The marketplace key is `sdd-misc-plugins`** (the `name` in `.claude-plugin/marketplace.json`): `/plugin install …@claude-plugins` fails with "not found in marketplace". Which copy a session then reads: memory `plugin-load-channels`.

## Version Bump

Tests first: `CLAUDE.md` § Testing.

```bash
NO_PUSH=1 ./scripts/release.sh <plugin> [patch|minor|major|X.Y.Z]   # default: patch
```

The header of the script lists the steps and the toggles.

- **`NO_PUSH=1` is not a dry run.** It commits the bump, seeds the caches and repoints the install records of every profile; only the push is left out.
- Without it, step 7 is a bare `git push` to the upstream of the current branch, which is not where this repository's pushes go (§ Where to push). So always release with `NO_PUSH=1` and push by hand.
- Never bump a version inline in a feature commit: the caches and the install records then stay on the old version, and `check-versions.sh` does not look at them.

### Release profiles (`.env`)

The release scripts read the profile rosters from the Git-ignored `.env` at the checkout root: JSON arrays of absolute or `~`-relative directories, each on one line.

```dotenv
CLAUDE_PROFILES=["~/.claude","~/profiles/alternate"]
CODEX_PROFILES=["~/.codex"]
```

An environment variable with the same name overrides the file. With no roster for a harness, the scripts use its active config directory (`CLAUDE_CONFIG_DIR` or `CODEX_HOME`), then its standard home directory. A profile that does not have the plugin is skipped, never given it.

### A failed release

Steps 0 to 0.9 (tests, build) fail before the bump commit: fix the cause and run `release.sh` again. The tests run on HEAD in a worktree of their own, so other sessions can work meanwhile; only a change in the released plugin's folder or in an uncommitted `README.md` stops the bump.

After the commit "chore: bump …" exists, do **not** run `release.sh` again: `patch` bumps a second time, and the same `X.Y.Z` stops at `git commit` with "nothing to commit" (tried 2026-12-27). Fix the cause, then run the local half alone and push by hand:

```bash
./scripts/sync-profiles.sh <plugin> <version>   # caches, Copilot, Codex, install records, parity
```

- `MARKETPLACE SKEW` (parity, step 6.5): a marketplace clone in one profile is at another git HEAD. Refresh it from the profile with the newest HEAD (`rsync -a --delete`; check for symlinks first, or you write through one into another profile).
- `MISSING CACHE` is the usual cause of "the plugin is installed but its hook never fires": the record names a version whose folder is not on disk.
- Then `/reload-plugins`, or restart the instances that use the plugin.

### Sanity loop and the pre-push parity guard

`scripts/pre-push-guard.sh` checks a push to `main` only (`PROTECTED_BRANCHES` adds branches), and only in a clone where `./scripts/install-hooks.sh` ran:

| It refuses | Override |
|---|---|
| a force push | `ALLOW_FORCE_PUSH_MAIN=1` |
| a changed plugin version while the profiles disagree about it (`check-profile-parity.sh`) | `SKIP_PARITY_CHECK=1` |
| changed plugin content with the version unchanged | `SKIP_VERSION_BUMP_CHECK=1` |

A push to another branch passes with none of these checks. The parity check is deliberately not in `tests/run-all.sh`: `release.sh` runs that before it repairs the caches and the records, so the check would stop the release on the drift that the release repairs.

## Where to push

Pushes of this repository go to `origin` `experiments-micurs`, not `main` (operator, 2026-12-25): `git push origin <sha>:refs/heads/experiments-micurs`. The operator had `experiments-albert` deleted: do not make it again. Name the remote and the branch each time: local `main` can be without an upstream, and then git refuses a bare `git push` and proposes `git push --set-upstream origin main`, which publishes; do not follow it.

A push to `origin/main` publishes to everyone who installs from GitHub and starts the workflow `auto-bump`, which can commit version bumps. Push there only when the operator names `main`.

CI starts by itself only on `main` and on pull requests. For another branch: `gh workflow run cross-platform-hooks.yml --ref experiments-micurs`.
