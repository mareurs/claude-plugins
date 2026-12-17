#!/bin/bash
# tests/test-codex-hooks-file-parses.sh — the hooks file that Codex reads for each plugin of the
# Codex marketplace holds the keys `description` and `hooks` only. Codex refuses a whole file that
# has another key (a Claude Code `modules` key gave "unknown field `modules`"), and then no hook
# of the plugin runs. Incident: session-bridge hooks.json, 2026-12-17.
#
# Codex reads `hooks` of <plugin>/.codex-plugin/plugin.json when the plugin has that manifest,
# else <plugin>/hooks/hooks.json.
source "$(dirname "${BASH_SOURCE[0]}")/lib/fixtures.sh"

echo "── Codex hooks file parses ──"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MARKET="$REPO_ROOT/.agents/plugins/marketplace.json"

# The path of the hooks file Codex reads for the plugin directory $1, empty when it has none.
codex_hooks_file() {
  local dir="$1" rel
  rel=$(jq -r '.hooks // empty' "$dir/.codex-plugin/plugin.json" 2>/dev/null)
  if [[ -n "$rel" ]]; then echo "$dir/${rel#./}"; return; fi
  [[ -f "$dir/hooks/hooks.json" ]] && echo "$dir/hooks/hooks.json"
}
# The keys of $1 that Codex does not accept, comma-joined; empty when all are accepted.
bad_keys() { jq -r '[keys[] | select(. != "description" and . != "hooks")] | join(",")' "$1"; }

# The predicate on fixtures: it must catch a `modules` key and pass a clean file.
FIX="$(mktemp -d)"
trap 'rm -rf "$FIX"' EXIT
printf '%s' '{"hooks":{},"modules":["./dm.ts"]}' > "$FIX/bad.json"
printf '%s' '{"description":"d","hooks":{}}' > "$FIX/ok.json"
[[ "$(bad_keys "$FIX/bad.json")" == "modules" ]] && pass "bad_keys names a modules key" || fail "bad_keys names a modules key"
[[ -z "$(bad_keys "$FIX/ok.json")" ]] && pass "bad_keys accepts description and hooks" || fail "bad_keys accepts description and hooks"

while read -r name path; do
  dir="$REPO_ROOT/${path#./}"
  file=$(codex_hooks_file "$dir")
  if [[ -z "$file" ]]; then pass "$name: no hooks file for Codex"; continue; fi
  if [[ ! -f "$file" ]]; then fail "$name: Codex hooks file exists" "missing: ${file#"$REPO_ROOT"/}"; continue; fi
  bad=$(bad_keys "$file")
  if [[ -z "$bad" ]]; then pass "$name: ${file#"$REPO_ROOT"/} has only description and hooks"
  else fail "$name: ${file#"$REPO_ROOT"/} has only description and hooks" "keys Codex rejects: $bad"; fi
done < <(jq -r '.plugins[] | "\(.name) \(.source.path)"' "$MARKET")

print_summary "codex hooks file parses"
