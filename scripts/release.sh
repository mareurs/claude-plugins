#!/usr/bin/env bash
# release.sh — one-shot release for cache-based directory-source plugins
# (buddy, codescout-companion). Collapses the whole version-bump "dance"
# (memory `development-commands` § Version Bump) into a single command.
#
# Usage:
#   ./scripts/release.sh <plugin> [<version>|patch|minor|major]   # default: patch
#   ./scripts/release.sh buddy 0.7.21
#   ./scripts/release.sh buddy patch
#   ./scripts/release.sh codescout-companion minor
#
# Env toggles:
#   NO_PUSH=1     do everything except `git push` (commits stay local)
#   SKIP_TESTS=1  skip the pre-flight test suites (when: CLAUDE.md § Testing)
#   MARKETPLACE=… override the marketplace key (default: sdd-misc-plugins)
#
# Steps (each gated; aborts on first failure):
#   0. pre-flight  — working tree clean; run-all.sh + buddy pytest green on HEAD, in a detached
#                    worktree that other sessions do not touch (scripts/lib-release-tests.sh)
#                    (buddy/.venv pytest, else the system python's; prints a
#                    SKIPPED line if neither — scripts/lib-buddy-pytest.sh)
#   0.5. build     — runs <plugin>/scripts/build.sh when it exists (session-bridge: cargo
#                    test + clippy + cargo install into ~/.cargo/bin); a red build aborts
#                    before any bump (scripts/lib-plugin-build.sh)
#   0.9. re-check  — README.md and the plugin are still what step 0 saw clean and tested (the tests
#                    took minutes; a peer's edit or commit in between would be released untested)
#   Steps 1 to 3 are scripts/bump-version.sh (the publish half, CI can run it alone); steps 4 to 6.5
#   are scripts/sync-profiles.sh (the local half, for this machine's profiles).
#   1. version     — bump <plugin>/.claude-plugin/plugin.json (and .codex-plugin/plugin.json when the
#                    plugin has one) + README.md table
#   2. consistency — scripts/check-versions.sh
#   3. commit      — "chore: bump <plugin> to <version>"
#   4. cache       — scripts/bump-cache.sh (seed each profile in lib-profiles.sh that has the plugin)
#   4.5. copilot    — scripts/sync-copilot.sh (separate app/marketplace; soft-skips
#                     if this machine has no Copilot install or this plugin isn't
#                     registered there)
#   4.6. codex      — scripts/sync-codex.py installs listed plugins and refreshes missing or
#                     stale local-marketplace caches with `codex plugin add`. It then renews
#                     existing approvals for content-only changes and lists new or redeclared
#                     hooks for /hooks. Soft-skips without Codex.
#   5. records     — repoint version + installPath in the install record of every profile
#                    that has the plugin (scripts/repoint-install-records.sh)
#   6. sanity      — recorded version's cache dir exists; installPath owns its profile
#   6.5. parity    — scripts/check-profile-parity.sh: every ARRAY element across every profile
#                    profiles is canonical, cached, and owns its profile (steps 5 and 6
#                    only ever look at element [0])
#   7. push        — unless NO_PUSH=1 (protected by the pre-push-guard hook if
#                     installed — see ./scripts/install-hooks.sh)
#   8. reminds the operator to reload affected Claude Code plugins

# The braces make bash read the whole script before it runs a line, so an edit of this file by another
# session does not break a release that lasts minutes. The last line inside is `exit`.
{
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

PLUGIN="${1:?usage: release.sh <plugin> [<version>|patch|minor|major]}"
BUMP="${2:-patch}"
MARKETPLACE="${MARKETPLACE:-sdd-misc-plugins}"
source "$REPO_ROOT/scripts/lib-profiles.sh"   # PROFILES
python3 -B "$REPO_ROOT/scripts/profile_paths.py" CODEX_PROFILES >/dev/null
PLUGIN_JSON="$PLUGIN/.claude-plugin/plugin.json"

[ -f "$PLUGIN_JSON" ] || { echo "✗ no $PLUGIN_JSON — unknown plugin '$PLUGIN'"; exit 1; }

CUR="$(jq -r '.version' "$PLUGIN_JSON")"
case "$BUMP" in
  patch|minor|major)
    IFS=. read -r MA MI PA <<<"$CUR"
    case "$BUMP" in
      patch) PA=$((PA + 1)) ;;
      minor) MI=$((MI + 1)); PA=0 ;;
      major) MA=$((MA + 1)); MI=0; PA=0 ;;
    esac
    VERSION="$MA.$MI.$PA" ;;
  *) VERSION="$BUMP" ;;   # explicit "X.Y.Z"
esac

echo "▶ release $PLUGIN: $CUR → $VERSION  (marketplace=$MARKETPLACE)"

# 0. pre-flight ----------------------------------------------------------------
if [ -n "$(git status --porcelain)" ]; then
  echo "✗ working tree not clean — commit or stash first:"; git status --short; exit 1
fi
TESTED="$(git rev-parse HEAD)"
# Local instruction files (gitignored): regenerate so a release never leaves a stale
# AGENTS.override.md, which Codex loads in place of AGENTS.md. No-op without local facts.
./scripts/gen-local-instructions.sh
if [ "${SKIP_TESTS:-0}" != "1" ]; then
  source "$REPO_ROOT/scripts/lib-release-tests.sh"
  run_release_tests "$REPO_ROOT" "$TESTED" || { echo "✗ tests red on $TESTED — NOT releasing"; exit 1; }
fi

# 0.5. build — run <plugin>/scripts/build.sh if the plugin has one (session-bridge:
#      cargo test, clippy, cargo install). Runs before any state changes, so a red
#      build leaves no bump commit, no cache and no record behind. -------------------
source "$REPO_ROOT/scripts/lib-plugin-build.sh"
run_plugin_build "$REPO_ROOT" "$PLUGIN" "$VERSION" || exit 1

# 0.9. the steps above take minutes, and other sessions share this checkout. What is released must
#      still be what step 0 saw clean and tested: README.md, which step 3 stages WHOLE (session-bridge
#      0.4.0 swept an sdd README row, 2026-11-26), and the plugin's folder, which step 4 copies from
#      the disk. Commits elsewhere are no reason to stop. The Cargo files are not checked: step 0.5
#      bumped them on purpose.
for f in README.md "$PLUGIN"; do
  CHANGED="$(git status --porcelain -- "$f" ":(exclude)$PLUGIN/mcp-server/Cargo.toml" ":(exclude)$PLUGIN/mcp-server/Cargo.lock")"
  [ "$f" != "$PLUGIN" ] || CHANGED="$CHANGED$(git diff --stat "$TESTED" HEAD -- "$f")"
  if [ -n "$CHANGED" ]; then
    echo "✗ $f changed since the pre-flight check (another session?) — NOT bumping. Commit or stash it, then re-run."
    printf '%s\n' "$CHANGED"; exit 1
  fi
done

# 1. bump version sources, check them, commit ---------------------------------
#    scripts/bump-version.sh is the publish half: the version files, the README row,
#    check-versions.sh, one commit. CI can run it alone. It refuses an uncommitted README.md
#    or version file, and a version that is not X.Y.Z.
./scripts/bump-version.sh "$PLUGIN" "$VERSION"

# 4 to 6.5. the local half: caches, Copilot, Codex, install records, parity ----
#    scripts/sync-profiles.sh. After a pull that brought a bump commit, run it on its own.
MARKETPLACE="$MARKETPLACE" ./scripts/sync-profiles.sh "$PLUGIN" "$VERSION"

# 7. push ----------------------------------------------------------------------
if [ "${NO_PUSH:-0}" = "1" ]; then echo "▶ NO_PUSH=1 — committed locally, not pushed"; else git push; fi

# 8. reload the installed plugins ----------------------------------------------
cat <<EOF

✅ $PLUGIN $VERSION released ($([ "${NO_PUSH:-0}" = "1" ] && echo local || echo pushed)).

Run /reload-plugins or cold-restart the Claude Code instances using $PLUGIN.
If Codex sync refreshed the plugin cache, open a new Codex thread or restart
Codex and resume the current thread.
EOF
exit 0
}
