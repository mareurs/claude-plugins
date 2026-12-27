# Development Commands

## Testing

```bash
# Root plugin (bash tests)
./tests/run-all.sh

# buddy plugin (Python tests)
cd buddy && pytest

# Version consistency check (before any bump)
./scripts/check-versions.sh
```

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

The `.sh` names this section used to give (`session-start.sh`, `pre-tool-guard.sh`) no
longer exist — the hooks were ported to node. `*.test.sh` files are bash *test drivers*
for those hooks, not the hooks themselves.

**A guard test that reads your ambient config is not hermetic.** `pre-tool-guard.test.sh`
builds synthetic fixture projects (each with a `.mcp.json` whose command contains
`codescout`, so `detect.mjs`'s `/codescout/` regex matches) under its own temp dir. It
used to hardcode the two live repo checkouts as dispatch CWDs, which only worked on the
author's machine. It still exports `CS_COMPANION_IGNORE_PROJECT_CONFIG=1` so a developer's
`.claude/codescout-companion.json` opt-out cannot turn it red; set that env var if you
drive the hook by hand from a repo that carries an opt-out. See `guard-hardening-session-log:F-3`.
## Installing Plugins

```
/plugin marketplace add mareurs/claude-plugins
/plugin install codescout-companion@sdd-misc-plugins
/plugin install sdd@sdd-misc-plugins
```

**The marketplace key is `sdd-misc-plugins`** (the `name` in `.claude-plugin/marketplace.json`). It is what every install record and `release.sh` use, and `/plugin install …@claude-plugins` fails with "not found in marketplace" (verified 2026-11-09 on a clean profile). A `source: directory` registration uses the checkout as its `installLocation`. **Claude Code loads hooks and skills from the working tree there; Codex and a git-source install read a versioned copy** (see the repo `CLAUDE.md`, § Plugin Install Path).

## Version Bump (after tests pass)

**One command runs the whole dance** — do not do the steps by hand:

```bash
./scripts/release.sh <plugin> [patch|minor|major|X.Y.Z]   # default: patch
```

Gated, aborting on first failure: pre-flight (clean tree + `./tests/run-all.sh` + buddy
pytest) → bump `plugin.json` + the README table → `check-versions.sh` → commit → seed the
versioned cache in every configured Claude Code profile that has the plugin → repoint `version` +
`installPath` in each install record → sanity loop → `check-profile-parity.sh` (step 6.5) → push. `NO_PUSH=1` dry-runs it;
`SKIP_TESTS=1` skips the suites. **The script header is authoritative.**

### Release profiles (`.env`)

The release scripts read the profile rosters from the Git-ignored `.env` at the checkout root: JSON arrays of absolute or `~`-relative directories, each on one line.

```dotenv
CLAUDE_PROFILES=["~/.claude","~/profiles/alternate"]
CODEX_PROFILES=["~/.codex"]
```

An environment variable with the same name overrides the file. With no roster for a harness, the scripts use its active config directory (`CLAUDE_CONFIG_DIR` or `CODEX_HOME`), then its standard home directory.

### After the release

If step 6.5 reports `MARKETPLACE SKEW`, the release has already committed and seeded the caches but did not push. Refresh the stale marketplace clone from the profile with the newest HEAD (`rsync -a --delete`, after checking for symlinks), re-run `./scripts/check-profile-parity.sh`, then `git push`.

Reload the plugin with `/reload-plugins` or cold-restart the Claude Code instances
using it. Hook registration resolves at process launch.

**Never bump the version inline in a feature commit.** It gets you the number without any
of the machinery the number promises: `check-versions.sh` compares `plugin.json` to the
README and never looks at install records, and `check-profile-parity.sh` runs only
as part of the release and the pre-push guard. The release updates the configured
profiles and verifies their install records and caches.

### Sanity loop and the pre-push parity guard

Detail moved out of the repo `CLAUDE.md` § Version Management; the short form there points here.

The sanity loop guards the two classic failure classes: a **missing cache dir** — the #1
cause of "plugin appears installed but hook never fires" (`installed_plugins.json` claims a
version at a path that isn't on disk) — and **cross-profile `installPath` drift** (a record
whose `installPath` points at another profile's cache).

Closed 2026-08-28 by a second guard in `scripts/pre-push-guard.sh`: when a pushed range
touches a `<plugin>/.claude-plugin/plugin.json`, parity must pass for that plugin.
**Opt-in per clone — `./scripts/install-hooks.sh`** (git hooks are local, never synced).
It fires only on a version change, so ordinary pushes are never gated on local profile
state; it is a no-op during a real release, which has already repaired and verified parity
at step 6.5 before it pushes at step 7; and a machine with no profiles passes, because
`check-profile-parity.sh` reports "not installed in any profile" and exits 0. Override
with `SKIP_PARITY_CHECK=1`. Covered by `tests/test-pre-push-guard.sh`.

It deliberately does **not** live in `tests/run-all.sh`: `release.sh` runs that at step 0,
*before* seeding caches and repointing records, so gating there would abort the release on
exactly the drift the release exists to repair.

## Where to push

Pushes of this repository go to `origin` `experiments-micurs`, not `main` (operator, 2026-12-25): `git push origin <sha>:refs/heads/experiments-micurs`. The operator had `experiments-albert` deleted the same day: do not make it again. Name the remote and the branch each time: on the laptop, local `main` tracks the remote `desktop`, whose folder does not exist there.

A push to `origin/main` publishes to everyone who installs from GitHub and starts the workflow `auto-bump`, which can commit version bumps. Push there only when the operator names `main`.

CI starts by itself only on `main` and on pull requests. For another branch: `gh workflow run cross-platform-hooks.yml --ref experiments-micurs`.
