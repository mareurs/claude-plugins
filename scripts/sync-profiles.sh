#!/usr/bin/env bash
# sync-profiles.sh <plugin> <version> — the local half of a release (steps 4 to 6.5 of release.sh).
# Seeds the versioned cache of every profile, syncs Copilot and Codex, repoints the install
# records, checks profile parity. Needs the profiles of THIS machine, so CI does not run it;
# after a pull that brought a bump commit, run it on a workstation. The publish half is
# scripts/bump-version.sh. Env: MARKETPLACE (default sdd-misc-plugins).
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

PLUGIN="${1:?usage: sync-profiles.sh <plugin> <version>}"
VERSION="${2:?usage: sync-profiles.sh <plugin> <version>}"
MARKETPLACE="${MARKETPLACE:-sdd-misc-plugins}"

# 4. seed the versioned cache in all profiles ----------------------------------
./scripts/bump-cache.sh "$PLUGIN" "$VERSION"

# 4.5. sync to GitHub Copilot's separate marketplace/cache (soft-skips if this
#      machine has no Copilot install, or this plugin isn't registered there) --
./scripts/sync-copilot.sh "$PLUGIN" "$VERSION"

# 4.6. sync to Codex: re-add the plugin and renew the hook approvals the add cancels ----
#      (soft-skips if this machine has no Codex or the plugin is not installed there).
python3 ./scripts/sync-codex.py "$PLUGIN" "$VERSION" --all-profiles || {
  echo "✗ Codex sync failed — NOT pushing. Fix the Codex side (see the lines above), then re-run."; exit 1; }

# 5 + 6. repoint version + installPath in the install record of every profile that has
#        the plugin, then sanity-check (cache dir exists; installPath owns its profile).
#        Profiles without the plugin are skipped, never given it (F-15).
MARKETPLACE="$MARKETPLACE" ./scripts/repoint-install-records.sh "$PLUGIN" "$VERSION"

# 6.5. profile parity — EVERY array element, not just [0] ----------------------
# Check every scope in the install records and verify marketplace registrations.
./scripts/check-profile-parity.sh "$PLUGIN" || {
  echo "✗ profile parity failed — NOT pushing. Fix the records above, then re-run."; exit 1; }
