#!/usr/bin/env bash
# tests/test-oss-boundary.sh — tests for scripts/check-oss-boundary.py and scripts/pre-commit-guard.sh

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CHECKER="$REPO_ROOT/scripts/check-oss-boundary.py"
PASS=0
FAIL=0

ok()   { PASS=$((PASS + 1)); echo "  ✓ $1"; }
fail() { FAIL=$((FAIL + 1)); echo "  ✗ $1" >&2; }

TMP_BASE="$(mktemp -d "${TMPDIR:-/tmp}/test-oss-boundary-XXXXXX")"
trap 'rm -rf "$TMP_BASE"' EXIT

init_repo() {
  local dir="$1"
  mkdir -p "$dir"
  git -C "$dir" init -q
  git -C "$dir" config commit.gpgsign false
  git -C "$dir" config user.name test
  git -C "$dir" config user.email test@example.invalid
}

echo "=== test-oss-boundary ==="

# 1. Clean repo passes with configured tokens
R1="$TMP_BASE/r1"
init_repo "$R1"
printf 'hello neutral world\n' > "$R1/README.md"
git -C "$R1" add README.md
git -C "$R1" commit -q -m "init"

if CODESCOUT_PRIVATE_TOKENS="acmewidget,secretcodename" python3 "$CHECKER" --repo "$R1" --skip-box-check; then
  ok "clean repo passes with configured tokens"
else
  fail "clean repo unexpectedly failed"
fi

# 2. Tracked content match fails (case-insensitive word boundary)
printf 'mentions AcmeWidget here\n' > "$R1/notes.md"
git -C "$R1" add notes.md
git -C "$R1" commit -q -m "add leak"
out="$(CODESCOUT_PRIVATE_TOKENS="acmewidget,secretcodename" python3 "$CHECKER" --repo "$R1" --skip-box-check 2>&1 || true)"
if echo "$out" | grep -q "content: notes.md:1"; then
  ok "tracked content match fails with file:line"
else
  fail "tracked content match did not report notes.md:1 (got: $out)"
fi

# 3. Tracked path match fails even when content is clean (including adjacent digits/letters)
R2="$TMP_BASE/r2"
init_repo "$R2"
mkdir -p "$R2/evals/acmewidget-case" "$R2/evals/acmewidget2"
printf 'completely neutral content\n' > "$R2/evals/acmewidget-case/prompt.md"
printf 'completely neutral content\n' > "$R2/evals/acmewidget2/prompt.md"
git -C "$R2" add -A
git -C "$R2" commit -q -m "add path leak"
out="$(CODESCOUT_PRIVATE_TOKENS="acmewidget" python3 "$CHECKER" --repo "$R2" --skip-box-check 2>&1 || true)"
if echo "$out" | grep -q "path: evals/acmewidget-case/prompt.md" && echo "$out" | grep -q "path: evals/acmewidget2/prompt.md"; then
  ok "tracked path match fails with path (including substring matches)"
else
  fail "tracked path match did not report both paths (got: $out)"
fi

# 4. --staged mode catches staged content and path leaks, ignores unstaged working-tree edits
R3="$TMP_BASE/r3"
init_repo "$R3"
printf 'clean\n' > "$R3/clean.txt"
git -C "$R3" add clean.txt
git -C "$R3" commit -q -m "init"
printf 'secretcodename unstaged\n' > "$R3/unstaged.txt"
if CODESCOUT_PRIVATE_TOKENS="secretcodename" python3 "$CHECKER" --repo "$R3" --staged --skip-box-check; then
  ok "--staged ignores untracked/unstaged files"
else
  fail "--staged failed on untracked file"
fi
git -C "$R3" add unstaged.txt
if ! CODESCOUT_PRIVATE_TOKENS="secretcodename" python3 "$CHECKER" --repo "$R3" --staged --skip-box-check >/dev/null 2>&1; then
  ok "--staged rejects staged content leak"
else
  fail "--staged missed staged content leak"
fi

# 4b. pre-commit-guard.sh invokes checker in --staged mode and respects SKIP_OSS_BOUNDARY_CHECK=1
mkdir -p "$R3/scripts"
cp "$CHECKER" "$REPO_ROOT/scripts/pre-commit-guard.sh" "$R3/scripts/"
if ! (cd "$R3" && CODESCOUT_PRIVATE_TOKENS="secretcodename" bash scripts/pre-commit-guard.sh >/dev/null 2>&1); then
  ok "pre-commit-guard.sh rejects staged leak"
else
  fail "pre-commit-guard.sh missed staged leak"
fi
if (cd "$R3" && SKIP_OSS_BOUNDARY_CHECK=1 CODESCOUT_PRIVATE_TOKENS="secretcodename" bash scripts/pre-commit-guard.sh); then
  ok "pre-commit-guard.sh honors SKIP_OSS_BOUNDARY_CHECK=1"
else
  fail "pre-commit-guard.sh ignored SKIP_OSS_BOUNDARY_CHECK=1"
fi

# 5. .codescout/private-tokens.txt works in main checkout and linked worktree
R4="$TMP_BASE/r4"
init_repo "$R4"
mkdir -p "$R4/.codescout"
printf '# comment line\n\nsecretcodename\n' > "$R4/.codescout/private-tokens.txt"
printf 'neutral\n' > "$R4/a.txt"
git -C "$R4" add a.txt
git -C "$R4" commit -q -m "init"
WT="$TMP_BASE/r4-wt"
git -C "$R4" worktree add -q -b wt-branch "$WT"
printf 'leaked secretcodename\n' > "$WT/a.txt"
git -C "$WT" add a.txt
if ! env -u CODESCOUT_PRIVATE_TOKENS python3 "$CHECKER" --repo "$WT" --staged --skip-box-check >/dev/null 2>&1; then
  ok "linked worktree inherits main checkout .codescout/private-tokens.txt"
else
  fail "linked worktree did not inherit .codescout/private-tokens.txt"
fi

# 5b. Non-default collection box-check problems are caught (not only runtime/runtime)
if command -v codescout >/dev/null 2>&1; then
  R5="$TMP_BASE/r5"
  init_repo "$R5"
  mkdir -p "$R5/docs/boxes/runtime/runtime" "$R5/docs/boxes/quality/bugs"
  cat > "$R5/docs/boxes/runtime/readme.md" <<'MD'
---
kind: box
title: Runtime
---

# Runtime
MD
  cat > "$R5/docs/boxes/runtime/runtime/readme.md" <<'MD'
---
kind: collection
title: Runtime
lifetime: ledger
commit: new-entries
entry_kinds: [note]
initial_status: open
statuses:
  open: open
  done: terminal
---

# Runtime
MD
  cat > "$R5/docs/boxes/quality/readme.md" <<'MD'
---
kind: box
title: Quality
---

# Quality
MD
  cat > "$R5/docs/boxes/quality/bugs/readme.md" <<'MD'
---
kind: collection
title: Bugs
lifetime: ledger
commit: new-entries
entry_kinds: [bug]
initial_status: open
statuses:
  open: open
  fixed: terminal
---

# Bugs
MD
  cat > "$R5/docs/boxes/quality/bugs/2026-12-17-missing-status-since.md" <<'MD'
---
kind: entry
status: open
title: Missing status_since
created: 2026-12-17
entry_kind: bug
---

Body.
MD
  git -C "$R5" add -A
  git -C "$R5" commit -q -m "init boxes"
  out="$(env -u CODESCOUT_PRIVATE_TOKENS python3 "$CHECKER" --repo "$R5" 2>&1 || true)"
  if echo "$out" | grep -q "box quality/bugs check (problems):"; then
    ok "box check catches problems in non-default collections"
  else
    fail "box check missed problem in quality/bugs (got: $out)"
  fi
fi

# 6. Real repository passes box check (umbrella-free) and configured-token scan
if python3 "$CHECKER" --repo "$REPO_ROOT"; then
  ok "real repository passes OSS boundary check"
else
  fail "real repository failed OSS boundary check"
fi

echo "Results: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
