#!/usr/bin/env bash
# tests/test-bump-version.sh — scripts/bump-version.sh: the publish half of a release.
# It bumps the version files and the README row, runs check-versions.sh and commits. It touches no
# profile, cache or install record, so CI can run it (design: docs/superpowers/specs/2026-11-29-auto-bump-and-autoupdate-design.md).
source "$(dirname "${BASH_SOURCE[0]}")/lib/fixtures.sh"

echo "── bump-version ──"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
H="$(mktemp -d)"; trap 'rm -rf "$H"' EXIT
PLUGIN=codescout-companion

make_clone() {
  rm -rf "$H/repo"
  git clone -q --no-hardlinks "$ROOT" "$H/repo" || return 1
  cp "$ROOT/scripts/bump-version.sh" "$H/repo/scripts/bump-version.sh"
  git -C "$H/repo" config user.email t@example.com; git -C "$H/repo" config user.name t
  git -C "$H/repo" commit -qam "test: the scripts under test" >/dev/null 2>&1 || true
}
# Exercise the default independently of the release that launched the suite.
unset BUMP_COAUTHOR
bump() { (cd "$H/repo" && HOME="$H/home" ./scripts/bump-version.sh "$@" 2>&1); }
head_sha() { git -C "$H/repo" rev-parse HEAD; }

make_clone || { fail "fixture: scratch clone" "git clone failed"; print_summary "bump-version"; exit 1; }

# --- a bump commits the version files and one README row, and nothing else ---
out="$(bump $PLUGIN 9.9.9)"; rc=$?
[ "$rc" = 0 ] && pass "bump exits 0" || fail "bump exits 0" "rc=$rc $out"
[ "$(jq -r .version "$H/repo/$PLUGIN/.claude-plugin/plugin.json")" = 9.9.9 ] && pass "plugin.json is bumped" || fail "plugin.json is bumped"
[ "$(jq -r .version "$H/repo/$PLUGIN/.codex-plugin/plugin.json")" = 9.9.9 ] && pass "the Codex manifest is bumped too" || fail "the Codex manifest is bumped too"
[ "$(git -C "$H/repo" log -1 --format=%s)" = "chore: bump $PLUGIN to 9.9.9" ] && pass "the commit subject names plugin and version" \
  || fail "the commit subject names plugin and version" "$(git -C "$H/repo" log -1 --format=%s)"
files="$(git -C "$H/repo" show --name-only --format= HEAD | LC_ALL=C sort | tr '\n' ' ')"
want="README.md $PLUGIN/.claude-plugin/plugin.json $PLUGIN/.codex-plugin/plugin.json $PLUGIN/package.json "
[ "$files" = "$want" ] && pass "the commit holds the three manifests and README.md only" \
  || fail "the commit holds the three manifests and README.md only" "$files"
nl="$(git -C "$H/repo" show --numstat --format= HEAD -- README.md | awk '{print $1 + $2}')"
[ "$nl" = 2 ] && pass "README.md changes one row" || fail "README.md changes one row" "changed lines: $nl"
git -C "$H/repo" log -1 --format=%b | grep -q '^Co-Authored-By:' && pass "the default message keeps the Co-Authored-By trailer" || fail "the default message keeps the Co-Authored-By trailer"

# --- CI signs no co-author: an empty BUMP_COAUTHOR drops the trailer ---
out="$(BUMP_COAUTHOR= bump $PLUGIN 9.9.10)"; rc=$?
[ "$rc" = 0 ] && ! git -C "$H/repo" log -1 --format=%b | grep -q 'Co-Authored-By' && pass "an empty BUMP_COAUTHOR leaves no trailer" \
  || fail "an empty BUMP_COAUTHOR leaves no trailer" "rc=$rc $out"

# --- refusals leave the history alone ---
before="$(head_sha)"
out="$(bump $PLUGIN latest)"; rc=$?
[ "$rc" != 0 ] && printf '%s' "$out" | grep -q 'X.Y.Z' && [ "$(head_sha)" = "$before" ] && pass "a version that is not X.Y.Z is refused, naming the form" \
  || fail "a version that is not X.Y.Z is refused, naming the form" "rc=$rc $out"
out="$(bump no-such-plugin 1.0.0)"; rc=$?
[ "$rc" != 0 ] && printf '%s' "$out" | grep -q 'no-such-plugin' && [ "$(head_sha)" = "$before" ] && pass "an unknown plugin is refused" || fail "an unknown plugin is refused" "rc=$rc $out"
echo "peer edit" >> "$H/repo/README.md"
out="$(bump $PLUGIN 9.9.11)"; rc=$?
[ "$rc" != 0 ] && printf '%s' "$out" | grep -q 'uncommitted' && [ "$(head_sha)" = "$before" ] && pass "an uncommitted README.md stops the bump: it would be swept into the commit" \
  || fail "an uncommitted README.md stops the bump" "rc=$rc $out"
git -C "$H/repo" checkout -q -- README.md

# --- the consistency gate runs before the commit ---
jq '.plugins[0].version = "1.0.0"' "$H/repo/.claude-plugin/marketplace.json" > "$H/m.json" && cp "$H/m.json" "$H/repo/.claude-plugin/marketplace.json"
git -C "$H/repo" commit -qam "test: a version field in marketplace.json"
before="$(head_sha)"
out="$(bump $PLUGIN 9.9.12)"; rc=$?
[ "$rc" != 0 ] && [ "$(head_sha)" = "$before" ] && pass "a failing check-versions.sh stops the bump before the commit" \
  || fail "a failing check-versions.sh stops the bump before the commit" "rc=$rc $(printf '%s' "$out" | tail -3)"

# --- it never touches a profile, a cache or an install record ---
mkdir -p "$H/home/.claude/plugins"
make_clone
(cd "$H/repo" && HOME="$H/home" ./scripts/bump-version.sh $PLUGIN 9.9.13 >/dev/null 2>&1)
[ -z "$(find "$H/home" -type f 2>/dev/null)" ] && pass "no file is written under HOME" || fail "no file is written under HOME" "$(find "$H/home" -type f | head -3)"

print_summary "bump-version"
