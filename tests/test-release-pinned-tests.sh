#!/bin/bash
# tests/test-release-pinned-tests.sh — release.sh tests one commit, not a checkout that others change.
#
# The suite takes minutes in a checkout that other sessions share. On 2026-12-27 three sessions had
# to agree by message to leave it still. release.sh now runs the suite in a detached worktree of the
# commit, and refuses the bump when the released plugin changed meanwhile.
#
# The releases run in a scratch clone with a fake HOME, as in test-release-guard.sh. The clone's
# run-all.sh is a stub that plays the other session, and then reports what the tested tree holds.
source "$(dirname "${BASH_SOURCE[0]}")/lib/fixtures.sh"

echo "── release-pinned-tests ──"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
H="$(mktemp -d)"
trap 'rm -rf "$H"' EXIT
mkdir -p "$H/home" "$H/bin"
printf '#!/bin/bash\necho "$*" >> "%s/npm.log"\n' "$H" > "$H/bin/npm"; chmod +x "$H/bin/npm"
unset CLAUDE_PROFILES CODEX_PROFILES

# prepare <what the other session does in $MAIN while the suite runs> [<exit code of the suite>]
prepare() {
  rm -rf "$H/repo" "$H/seen" "$H/npm.log"
  git clone -q --no-hardlinks "$ROOT" "$H/repo" || return 1
  cp "$ROOT"/scripts/*.sh "$H/repo/scripts/"
  git -C "$H/repo" config user.email t@example.com; git -C "$H/repo" config user.name t
  printf '#!/bin/bash\nexit 0\n' > "$H/repo/scripts/gen-local-instructions.sh"
  printf 'run_buddy_pytest() { echo "pytest in $PWD" >> "%s/seen"; }\n' "$H" > "$H/repo/scripts/lib-buddy-pytest.sh"
  echo original > "$H/repo/probe.txt"; echo original > "$H/repo/sdd/probe.txt"
  cat > "$H/repo/tests/run-all.sh" <<STUB
#!/bin/bash
( MAIN="$H/repo"; cd "\$MAIN"; $1 ) >/dev/null 2>&1
{ echo "suite in \$PWD"; echo "head \$(git rev-parse HEAD)"; echo "all=\$CS_TEST_ALL"; cat probe.txt sdd/probe.txt; } >> "$H/seen"
exit ${2:-0}
STUB
  git -C "$H/repo" add -A; git -C "$H/repo" commit -qm "test: fixture"
  BEFORE="$(git -C "$H/repo" rev-parse HEAD)"
}
release() { (cd "$H/repo" && env HOME="$H/home" CLAUDE_CONFIG_DIR="$H/home/.claude" CODEX_HOME="$H/home/.codex" PATH="$H/bin:$PATH" NO_PUSH=1 ./scripts/release.sh sdd patch 2>&1); }
no_tree_left() { # <case>
  [ "$(git -C "$H/repo" worktree list | wc -l)" = 1 ] && [ -z "$(find "$H" -maxdepth 1 -name 'repo-release-tests-*')" ] \
    && pass "$1: no test worktree is left" || fail "$1: no test worktree is left" "$(git -C "$H/repo" worktree list; ls "$H")"
}
bumped() { git -C "$H/repo" log --format=%s "$BEFORE..HEAD" | grep -q "^chore: bump sdd to"; }

# --- another session edits one file and commits another, both outside the plugin ---
prepare 'echo theirs > probe.txt; echo x > other.txt; git add other.txt; git commit -qm peer -- other.txt' \
  || { fail "fixture: scratch clone" "git clone failed"; print_summary "release-pinned-tests"; exit 1; }
out="$(release)"; rc=$?
seen="$(cat "$H/seen" 2>/dev/null)"
[ "$(cat "$H/repo/probe.txt")" = theirs ] && [ "$(git -C "$H/repo" log -1 --format=%s HEAD~1)" = peer ] \
  && pass "control: the other session did change the main checkout" || fail "control: the other session did change the main checkout" "$out"
printf '%s' "$seen" | grep -q "^head $BEFORE$" && [ "$(printf '%s\n' "$seen" | grep -c '^original$')" = 2 ] \
  && pass "the suite sees the released commit, and not the edits made during the run" \
  || fail "the suite sees the released commit, and not the edits made during the run" "$seen"
printf '%s' "$seen" | grep -q "^suite in $H/repo-release-tests-" && printf '%s' "$seen" | grep -q "^pytest in $H/repo-release-tests-" \
  && pass "run-all.sh and buddy's pytest run in the test worktree" || fail "run-all.sh and buddy's pytest run in the test worktree" "$seen"
printf '%s' "$seen" | grep -q "^all=1$" && pass "the suite runs with CS_TEST_ALL=1" || fail "the suite runs with CS_TEST_ALL=1" "$seen"
grep -q -- "^ci --prefix $H/repo-release-tests-[^ ]*/codescout-companion " "$H/npm.log" 2>/dev/null \
  && pass "npm ci fills node_modules in the test worktree" || fail "npm ci fills node_modules in the test worktree" "$(cat "$H/npm.log" 2>&1)"
[ "$rc" = 0 ] && bumped && pass "changes outside the plugin do not stop the release" \
  || fail "changes outside the plugin do not stop the release" "rc=$rc $(printf '%s' "$out" | tail -8)"
no_tree_left "green suite"

# --- another session commits to the released plugin ---
prepare 'echo theirs > sdd/probe.txt; git commit -qam peer'
out="$(release)"; rc=$?
[ "$rc" != 0 ] && ! bumped && printf '%s' "$out" | grep -q "sdd changed since the pre-flight check" \
  && pass "a commit to the released plugin during the suite stops the release" \
  || fail "a commit to the released plugin during the suite stops the release" "rc=$rc $(printf '%s' "$out" | tail -8)"

# --- another session leaves a new file, not committed, in the released plugin ---
prepare 'echo theirs > sdd/new.txt'
out="$(release)"; rc=$?
[ "$rc" != 0 ] && ! bumped && printf '%s' "$out" | grep -q "sdd changed since the pre-flight check" \
  && pass "an uncommitted file in the released plugin stops the release" \
  || fail "an uncommitted file in the released plugin stops the release" "rc=$rc $(printf '%s' "$out" | tail -8)"

# --- a red suite ---
prepare 'true' 1
out="$(release)"; rc=$?
[ "$rc" != 0 ] && ! bumped && printf '%s' "$out" | grep -q "tests red on $BEFORE" \
  && pass "a red suite stops the release and names the commit" \
  || fail "a red suite stops the release and names the commit" "rc=$rc $(printf '%s' "$out" | tail -8)"
no_tree_left "red suite"

# --- another session rewrites release.sh in place during the run ---
prepare '{ printf "#!/bin/bash\n%0500d\n" 0 | tr 0 "#"; cat scripts/release.sh; } > "$MAIN.rel"; cat "$MAIN.rel" > scripts/release.sh; rm "$MAIN.rel"'
out="$(release)"; rc=$?
[ "$rc" = 0 ] && bumped && pass "a rewrite of release.sh does not break the release in progress" \
  || fail "a rewrite of release.sh does not break the release in progress" "rc=$rc $(printf '%s' "$out" | tail -8)"

print_summary "release-pinned-tests"
