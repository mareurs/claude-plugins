#!/usr/bin/env bash
# bump-version.sh <plugin> <X.Y.Z> — the publish half of a release (steps 1 to 3 of release.sh).
# Bumps the version files and the README table row, runs check-versions.sh, commits.
# Touches no profile, cache or install record, so CI can run it as well; the local half is
# scripts/sync-profiles.sh. Design: docs/superpowers/specs/2026-11-29-auto-bump-and-autoupdate-design.md
#
# Env:  BUMP_COAUTHOR  the Co-Authored-By value of the commit; empty = no trailer (CI sets it empty)
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

PLUGIN="${1:?usage: bump-version.sh <plugin> <X.Y.Z>}"
VERSION="${2:?usage: bump-version.sh <plugin> <X.Y.Z>}"
PLUGIN_JSON="$PLUGIN/.claude-plugin/plugin.json"
PACKAGE_JSON="$PLUGIN/package.json"
CODEX_JSON="$PLUGIN/.codex-plugin/plugin.json"   # Codex reads this manifest when the plugin has one

[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "✗ the version must be X.Y.Z, got '$VERSION'"; exit 1; }
[ -f "$PLUGIN_JSON" ] || { echo "✗ no $PLUGIN_JSON — unknown plugin '$PLUGIN'"; exit 1; }

# The commit stages these files WHOLE: an edit that is not this bump's would land in it.
# (The Cargo files are not checked: a plugin's build step bumps them on purpose.)
for f in README.md "$PLUGIN_JSON" "$PACKAGE_JSON" "$CODEX_JSON"; do
  [ -f "$f" ] || continue
  if [ -n "$(git status --porcelain -- "$f")" ]; then
    echo "✗ $f has uncommitted changes — NOT bumping (they would be swept into the bump commit)."
    git status --short -- "$f"; exit 1
  fi
done

# 1. bump version sources ------------------------------------------------------
tmp="$(mktemp)"; jq --arg v "$VERSION" '.version = $v' "$PLUGIN_JSON" > "$tmp" && mv "$tmp" "$PLUGIN_JSON"
if [ -f "$PACKAGE_JSON" ]; then
  tmp="$(mktemp)"; jq --arg v "$VERSION" '.version = $v' "$PACKAGE_JSON" > "$tmp" && mv "$tmp" "$PACKAGE_JSON"
fi
if [ -f "$CODEX_JSON" ]; then
  tmp="$(mktemp)"; jq --arg v "$VERSION" '.version = $v' "$CODEX_JSON" > "$tmp" && mv "$tmp" "$CODEX_JSON"
fi
# README version-table row:  | **[<plugin>](./<plugin>/)** | <ver> | <desc> |
sed -i -E "s#(\*\*\[$PLUGIN\]\(\./$PLUGIN/\)\*\* [|] )[^ |]+( [|])#\1$VERSION\2#" README.md

# The README sed changes one row. More changed lines than that is not this release's edit.
n="$(git diff --numstat -- README.md | awk '{print $1 + $2}')"
if [ "${n:-0}" -gt 2 ]; then
  echo "✗ README.md has ${n} changed lines after the bump; this release changes one row. Check git diff README.md."; exit 1
fi

# 2. consistency gate (also catches a mis-fired README sed) --------------------
./scripts/check-versions.sh

# 3. commit the bump -----------------------------------------------------------
git add "$PLUGIN_JSON" README.md
[ -f "$PACKAGE_JSON" ] && git add "$PACKAGE_JSON"
[ -f "$CODEX_JSON" ] && git add "$CODEX_JSON"
# A plugin crate's Cargo.toml/Cargo.lock were bumped by the build step (step 0.5 of release.sh).
for f in "$PLUGIN/mcp-server/Cargo.toml" "$PLUGIN/mcp-server/Cargo.lock"; do
  [ -f "$f" ] && git add "$f"
done
COAUTHOR="${BUMP_COAUTHOR-Claude Opus 4.8 (1M context) <noreply@anthropic.com>}"
if [ -n "$COAUTHOR" ]; then
  git commit -m "chore: bump $PLUGIN to $VERSION" -m "Co-Authored-By: $COAUTHOR"
else
  git commit -m "chore: bump $PLUGIN to $VERSION"
fi
