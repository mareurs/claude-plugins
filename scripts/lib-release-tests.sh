#!/usr/bin/env bash
# scripts/lib-release-tests.sh — release.sh's test gate, on the commit and not on the checkout.
#
# Source this file, then call:
#   run_release_tests <repo-root> <commit>
#
# Other sessions edit and commit in the main checkout while the suite runs for minutes. So the
# suite runs in a detached worktree of <commit>, a sibling folder that is removed at the end, and
# its result belongs to that one commit. git does not carry node_modules into a worktree: `npm ci`
# installs what the lockfile of <commit> names, from the npm cache when it holds it.
#
# Returns 1 when the tree cannot be made or a suite is red. Tests: tests/test-release-pinned-tests.sh

run_release_tests() (
  root="$1" commit="$2"
  tree="$(mktemp -d "${root%/}-release-tests-XXXXXX")" || exit 1
  trap 'git -C "$root" worktree remove --force "$tree" 2>/dev/null; rm -rf "$tree"; git -C "$root" worktree prune' EXIT
  git -C "$root" worktree add --quiet --detach "$tree" "$commit" || exit 1
  # `|| exit 1` on each step: a caller that writes `run_release_tests … ||` turns off set -e in here.
  echo "▶ tests run on $commit in $tree"
  npm ci --prefix "$tree/codescout-companion" --prefer-offline --ignore-scripts --omit=optional --no-audit --no-fund \
    || { echo "✗ npm ci failed: the background-wake and codex suites need codescout-companion/node_modules"; exit 1; }
  [ ! -d "$root/buddy/.venv" ] || ln -s "$root/buddy/.venv" "$tree/buddy/.venv" || exit 1
  cd "$tree" || exit 1
  echo "▶ tests: CS_TEST_ALL=1 ./tests/run-all.sh"; CS_TEST_ALL=1 ./tests/run-all.sh || exit 1
  source "$tree/scripts/lib-buddy-pytest.sh"
  run_buddy_pytest buddy || exit 1
)
