#!/usr/bin/env bash
# plan-bumps.sh — read-only. For each plugin, which version bump the commits since its last
# release commit call for. The publish half of a release: CI runs it on merge to main and
# applies the bumps (docs/superpowers/specs/2026-11-29-auto-bump-and-autoupdate-design.md).
#
# Usage: scripts/plan-bumps.sh [--json]
#
# A plugin needs a bump when a commit since its last "chore: bump <plugin> to <v>" commit
# touched a file of its folder other than its version files, and the commit is not docs, test
# or chore. The bump is major for "type!:" or "BREAKING CHANGE", minor for feat, else patch.
set -euo pipefail
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

json=0; [ "${1:-}" = "--json" ] && json=1
rows=()
for pj in */.claude-plugin/plugin.json; do
  p="${pj%%/*}"
  cur="$(jq -r '.version // empty' "$pj")"
  [ -n "$cur" ] || continue
  base="$(git log -1 --format=%H -E --grep="^chore: bump $p to " || true)"
  range="${base:+$base..}HEAD"
  subjects="$(git log --no-merges --format='%s%n%b' "$range" -- "$p" \
    ":(exclude)$p/.claude-plugin/plugin.json" ":(exclude)$p/.codex-plugin/plugin.json" \
    ":(exclude)$p/package.json" ":(exclude)$p/mcp-server/Cargo.toml" ":(exclude)$p/mcp-server/Cargo.lock" || true)"
  n="$(git log --no-merges --format=%s "$range" -- "$p" \
    ":(exclude)$p/.claude-plugin/plugin.json" ":(exclude)$p/.codex-plugin/plugin.json" \
    ":(exclude)$p/package.json" ":(exclude)$p/mcp-server/Cargo.toml" ":(exclude)$p/mcp-server/Cargo.lock" \
    | grep -c -v -E '^(docs|test|chore)(\(|:|!)' || true)"
  if [ "${n:-0}" -eq 0 ]; then rows+=("$p|$cur|-|0"); continue; fi
  if grep -q -E '^[a-z]+(\([^)]*\))?!:|BREAKING CHANGE' <<<"$subjects"; then kind=major
  elif grep -q -E '^feat(\(|:)' <<<"$subjects"; then kind=minor
  else kind=patch; fi
  IFS=. read -r MA MI PA <<<"$cur"
  case "$kind" in major) next="$((MA+1)).0.0";; minor) next="$MA.$((MI+1)).0";; *) next="$MA.$MI.$((PA+1))";; esac
  rows+=("$p|$cur|$next ($kind)|$n")
done

if [ "$json" = 1 ]; then
  printf '%s\n' "${rows[@]}" | jq -R 'split("|") | {plugin:.[0], current:.[1], next:.[2], commits:(.[3]|tonumber)}' | jq -s .
else
  printf '%-22s %-9s %-20s %s\n' PLUGIN CURRENT NEXT COMMITS
  for r in "${rows[@]}"; do IFS='|' read -r a b c d <<<"$r"; printf '%-22s %-9s %-20s %s\n' "$a" "$b" "$c" "$d"; done
fi
