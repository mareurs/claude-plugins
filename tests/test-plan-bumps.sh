#!/usr/bin/env bash
# tests/test-plan-bumps.sh — scripts/plan-bumps.sh names the bump each plugin needs
# from the commits since its last "chore: bump <plugin> to <v>" commit.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
W="$(mktemp -d)"; trap 'rm -rf "$W"' EXIT
pass=0; fail=0
check() { # name expected actual
  if [ "$2" = "$3" ]; then pass=$((pass+1)); else fail=$((fail+1)); echo "  FAIL: $1: expected [$2], got [$3]"; fi
}
cd "$W"
git init -q . && git config user.email t@t && git config user.name t
mkdir -p scripts; cp "$ROOT/scripts/plan-bumps.sh" scripts/
for p in pa pb; do mkdir -p "$p/.claude-plugin"; done
echo '{"name":"pa","version":"1.0.0"}' > pa/.claude-plugin/plugin.json
echo '{"name":"pb","version":"2.0.0"}' > pb/.claude-plugin/plugin.json
git add -A; git commit -q -m "chore: bump pa to 1.0.0"; git commit -q --allow-empty -m "chore: bump pb to 2.0.0"
row() { bash scripts/plan-bumps.sh | awk -v p="$1" '$1==p {print $3" "$4" "$5}'; }

check "no commit since the bump: nothing" "- 0 " "$(row pa)"

echo a > pa/a.txt; git add -A; git commit -q -m "fix(pa): a"
check "a fix is a patch" "1.0.1 (patch) 1" "$(row pa)"

echo b > pb/README.md; git add -A; git commit -q -m "docs(pb): b"
check "docs does not count" "- 0 " "$(row pb)"

echo c > pa/c.txt; git add -A; git commit -q -m "feat(pa): c"
check "a feat is a minor, over a fix" "1.1.0 (minor) 2" "$(row pa)"

echo d > pb/d.txt; git add -A; git commit -q -m "feat(pb)!: d"
check "a bang is a major" "3.0.0 (major) 1" "$(row pb)"

# a change to the version file only is the bump itself, not a reason for one
echo '{"name":"pa","version":"1.0.0","x":1}' > pa/.claude-plugin/plugin.json; git add -A; git commit -q -m "fix(pa): version file only"
check "a version-file-only commit does not count" "1.1.0 (minor) 2" "$(row pa)"

# a bump commit resets the count
git commit -q --allow-empty -m "chore: bump pa to 1.1.0"
check "a bump commit resets" "- 0 " "$(row pa)"

# a merge commit is not a commit of its own (both parents change pb, so the merge differs from each
# and git would list it when the log is limited to the folder)
git checkout -q -b side; echo e > pb/e.txt; git add -A; git commit -q -m "fix(pb): e"
git checkout -q -; echo f > pb/f.txt; git add -A; git commit -q -m "fix(pb): f"
git merge -q --no-ff side -m "Merge branch side"
check "a merge is not a commit of its own" "3.0.0 (major) 3" "$(row pb)"

# --json is valid and lists both plugins
check "json lists two plugins" "2" "$(bash scripts/plan-bumps.sh --json | jq 'length')"

echo "  ── plan-bumps: $pass passed, $fail failed"
[ "$fail" -eq 0 ]
