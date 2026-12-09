#!/bin/bash
# tests/test-statusline-primary.sh — resolve_primary lookup order.
#
# The primary (row 1) used to resolve only from the statusline plugin
# cache. No profile has an install record for statusline, so Claude
# Code's orphan sweep deleted that cache dir from ~/.claude-sdd and row 1
# silently degraded to the rate-limits fallback. The sibling statusline
# in the same checkout is now tried first; cache and $cfg/statusline.sh remain
# as fallbacks.
source "$(dirname "${BASH_SOURCE[0]}")/lib/fixtures.sh"

echo "── statusline-primary ──"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REAL_COMPOSED="$REPO_ROOT/buddy/scripts/statusline-composed.sh"

BASE_INPUT='{"model":{"display_name":"test-model"},"context_window":{"used_percentage":10,"context_window_size":200000}}'

# Fresh sandbox per test: a checkout-shaped tree holding a copy of the composed
# script, plus an empty CLAUDE_CONFIG_DIR (no creds → no background fetch).
SANDBOX=""
new_sandbox() {
  [ -n "$SANDBOX" ] && rm -rf "$SANDBOX"
  SANDBOX="$(mktemp -d)"
  mkdir -p "$SANDBOX/checkout/buddy/scripts" "$SANDBOX/config"
  cp "$REAL_COMPOSED" "$SANDBOX/checkout/buddy/scripts/"
  export CLAUDE_CONFIG_DIR="$SANDBOX/config"
  touch "$CLAUDE_CONFIG_DIR/buddy-statusline-self-off"
}
trap '[ -n "$SANDBOX" ] && rm -rf "$SANDBOX"' EXIT

# stub <path> <marker> — an executable primary that prints <marker>
stub() {
  mkdir -p "$(dirname "$1")"
  printf '#!/bin/bash\ncat >/dev/null\necho %s\n' "$2" > "$1"
  chmod +x "$1"
}
add_sibling() { stub "$SANDBOX/checkout/statusline/bin/statusline.sh" SIBLING-PRIMARY; }
add_cache()   { stub "$CLAUDE_CONFIG_DIR/plugins/cache/sdd-misc-plugins/statusline/9.9.9/bin/statusline.sh" CACHE-PRIMARY; }

render() {
  echo "$BASE_INPUT" | bash "$SANDBOX/checkout/buddy/scripts/statusline-composed.sh" 2>/dev/null
}

# ── Test 1: sibling in the same checkout is used when no cache exists ──
new_sandbox; add_sibling
OUT=$(render)
if echo "$OUT" | grep -q SIBLING-PRIMARY; then
  pass "sibling: used when cache is absent"
else
  fail "sibling: used when cache is absent" "got: $OUT"
fi

# ── Test 2: sibling wins over the plugin cache ──
new_sandbox; add_sibling; add_cache
OUT=$(render)
if echo "$OUT" | grep -q SIBLING-PRIMARY && ! echo "$OUT" | grep -q CACHE-PRIMARY; then
  pass "sibling: preferred over plugin cache"
else
  fail "sibling: preferred over plugin cache" "got: $OUT"
fi

# ── Test 3: no sibling → plugin cache still resolves ──
new_sandbox; add_cache
OUT=$(render)
if echo "$OUT" | grep -q CACHE-PRIMARY; then
  pass "cache: used when no sibling exists"
else
  fail "cache: used when no sibling exists" "got: $OUT"
fi

# ── Test 4: BUDDY_PRIMARY_STATUSLINE overrides the sibling ──
new_sandbox; add_sibling
stub "$SANDBOX/env-primary.sh" ENV-PRIMARY
OUT=$(echo "$BASE_INPUT" | BUDDY_PRIMARY_STATUSLINE="$SANDBOX/env-primary.sh" \
  bash "$SANDBOX/checkout/buddy/scripts/statusline-composed.sh" 2>/dev/null)
if echo "$OUT" | grep -q ENV-PRIMARY && ! echo "$OUT" | grep -q SIBLING-PRIMARY; then
  pass "env: BUDDY_PRIMARY_STATUSLINE overrides sibling"
else
  fail "env: BUDDY_PRIMARY_STATUSLINE overrides sibling" "got: $OUT"
fi

# ── Test 5: non-executable sibling is skipped ──
new_sandbox; add_sibling; add_cache
chmod -x "$SANDBOX/checkout/statusline/bin/statusline.sh"
OUT=$(render)
if echo "$OUT" | grep -q CACHE-PRIMARY; then
  pass "sibling: non-executable falls through to cache"
else
  fail "sibling: non-executable falls through to cache" "got: $OUT"
fi

# ── Test 6: the real repo layout resolves the real statusline ──
# Guards the relative path against the actual tree: the fallback never prints
# the model name, the primary always does.
new_sandbox
OUT=$(echo "$BASE_INPUT" | bash "$REAL_COMPOSED" 2>/dev/null)
if echo "$OUT" | grep -q "test-model"; then
  pass "repo layout: real statusline renders row 1"
else
  fail "repo layout: real statusline renders row 1" "got: $OUT"
fi

# Observe both renderers with stable output from the checkout-shaped fixture.
new_sandbox; add_sibling
printf '%s\n' 'print("BUDDY-ROWS")' > "$SANDBOX/checkout/buddy/scripts/statusline.py"
PRIMARY_OFF="$CLAUDE_CONFIG_DIR/buddy-statusline-primary-off"
SELF_OFF="$CLAUDE_CONFIG_DIR/buddy-statusline-self-off"
rm -f "$SELF_OFF"

OUT=$(render)
if [[ "$OUT" == *SIBLING-PRIMARY* && "$OUT" == *BUDDY-ROWS* ]]; then
  pass "display: both renderers are on by default"
else
  fail "display: both renderers are on by default" "got: $OUT"
fi

touch "$PRIMARY_OFF"
OUT=$(render)
if [[ "$OUT" != *SIBLING-PRIMARY* && "$OUT" == *BUDDY-ROWS* ]]; then
  pass "display: the primary marker hides only the primary"
else
  fail "display: the primary marker hides only the primary" "got: $OUT"
fi

rm -f "$PRIMARY_OFF"
touch "$SELF_OFF"
OUT=$(render)
if [[ "$OUT" == *SIBLING-PRIMARY* && "$OUT" != *BUDDY-ROWS* ]]; then
  pass "display: the self marker hides only the Buddy rows"
else
  fail "display: the self marker hides only the Buddy rows" "got: $OUT"
fi

touch "$PRIMARY_OFF"
OUT=$(render)
if [[ -z "$OUT" ]]; then
  pass "display: both markers suppress both renderers"
else
  fail "display: both markers suppress both renderers" "got: $OUT"
fi

rm -f "$PRIMARY_OFF" "$SELF_OFF"
OUT=$(BUDDY_SKIP_PRIMARY=1 BUDDY_SKIP_SELF=1 render)
if [[ "$OUT" == *SIBLING-PRIMARY* && "$OUT" == *BUDDY-ROWS* ]]; then
  pass "display: removing markers restores both renderers"
else
  fail "display: removing markers restores both renderers" "got: $OUT"
fi

print_summary "statusline-primary"
