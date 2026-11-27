#!/usr/bin/env bash
# scripts/lib-profiles.sh — the Claude Code profiles every release script covers.
#
# Source this file, then loop over "${PROFILES[@]}".
#
# The checkout's .env supplies the shared release roster.
#
# A profile whose install record lacks "<plugin>@<marketplace>" is skipped by bump-cache.sh,
# repoint-install-records.sh and check-profile-parity.sh: a release must not install a
# plugin into a profile that never had it (F-15). Test with profile_has_plugin.
_profile_paths="$(python3 -B "$(dirname "${BASH_SOURCE[0]}")/profile_paths.py" CLAUDE_PROFILES)" || return 1
PROFILES=()
while IFS= read -r _profile_path; do
  PROFILES+=("$_profile_path")
done <<< "$_profile_paths"
unset _profile_path _profile_paths

# profile_has_plugin <profile_dir> <plugin> <marketplace>
# Exit 0 iff the profile's installed_plugins.json exists and has the "<plugin>@<marketplace>" key.
profile_has_plugin() {
  local rec="$1/plugins/installed_plugins.json"
  [ -f "$rec" ] || return 1
  jq -e --arg k "$2@$3" '.plugins | has($k)' "$rec" >/dev/null 2>&1
}
