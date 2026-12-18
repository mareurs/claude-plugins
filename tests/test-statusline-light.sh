#!/bin/bash
# tests/test-statusline-light.sh — the buddy-statusline-light marker: one-row display.
#
# With the marker in the profile, statusline-composed.sh draws one row
# (model │ ctx │ 5h │ 7d │ directory │ ⎇ branch ✱n) and starts neither the primary script, nor
# Buddy's Python rows, nor the caveman badge. Without the marker the display is the
# composed one. Spec: docs/superpowers/specs/2026-12-16-statusline-light-design.md
source "$(dirname "${BASH_SOURCE[0]}")/lib/fixtures.sh"

echo "── statusline-light ──"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REAL_COMPOSED="$REPO_ROOT/buddy/scripts/statusline-composed.sh"

RL_DEFAULT='{"five_hour":{"used_percentage":12},"seven_day":{"used_percentage":25}}'

# Fresh sandbox per test: a checkout-shaped tree holding a copy of the composed
# script, an empty profile (no creds, so no background fetch) and a git repo on main.
SANDBOX=""
new_sandbox() {
  [ -n "$SANDBOX" ] && rm -rf "$SANDBOX"
  SANDBOX="$(mktemp -d)"
  mkdir -p "$SANDBOX/checkout/buddy/scripts" "$SANDBOX/config"
  cp "$REAL_COMPOSED" "$SANDBOX/checkout/buddy/scripts/"
  export CLAUDE_CONFIG_DIR="$SANDBOX/config"
  new_repo "$SANDBOX/repo" main
}
trap '[ -n "$SANDBOX" ] && rm -rf "$SANDBOX"' EXIT

# new_repo <dir> <branch> — one empty commit and one untracked file (so ✱1)
new_repo() {
  mkdir -p "$1"
  git -C "$1" init -q -b "$2"
  git -C "$1" -c user.name=t -c user.email=t@t -c commit.gpgsign=false commit -q --allow-empty -m i
  : > "$1/untracked.txt"
}

light_on()  { touch "$CLAUDE_CONFIG_DIR/buddy-statusline-light"; }
light_off() { rm -f "$CLAUDE_CONFIG_DIR/buddy-statusline-light"; }

# stub <path> <marker> — an executable primary that prints <marker>
stub() {
  mkdir -p "$(dirname "$1")"
  printf '#!/bin/bash\ncat >/dev/null\necho %s\n' "$2" > "$1"
  chmod +x "$1"
}
add_primary() { stub "$SANDBOX/checkout/statusline/bin/statusline.sh" SIBLING-PRIMARY; }
add_buddy()   { printf '%s\n' 'print("BUDDY-ROWS")' > "$SANDBOX/checkout/buddy/scripts/statusline.py"; }

# mk_input <ctx_pct> <dir> [rate_limits_json] — the stdin JSON of Claude Code
mk_input() {
  jq -nc --argjson ctx "$1" --arg dir "$2" --argjson rl "${3:-null}" '
    {session_id: "s1", model: {display_name: "test-model"},
     workspace: {current_dir: $dir}, context_window: {used_percentage: $ctx}}
    + (if $rl == null then {} else {rate_limits: $rl} end)'
}

render() { printf '%s' "$1" | bash "$SANDBOX/checkout/buddy/scripts/statusline-composed.sh" 2>/dev/null; }
plain()  { sed 's/\x1b\[[0-9;]*m//g'; }
lines()  { printf '%s\n' "$1" | wc -l; }

# expect <name> <got> <want> — exact comparison
expect() {
  if [[ "$2" == "$3" ]]; then pass "$1"; else fail "$1" "got: [$2] want: [$3]"; fi
}

# ── Test 1: the marker gives one row ──
new_sandbox; light_on
OUT=$(render "$(mk_input 34 "$SANDBOX/repo" "$RL_DEFAULT")")
expect "light: marker gives the row" "$(plain <<<"$OUT")" "test-model │ ctx 34% │ 5h 12% │ 7d 25% │ repo │ ⎇ main ✱1"
expect "light: marker gives exactly one line" "$(lines "$OUT")" "1"

# ── Test 2: no primary, no Python rows, no caveman badge ──
new_sandbox; light_on; add_primary; add_buddy; echo full > "$CLAUDE_CONFIG_DIR/.caveman-active"
OUT=$(render "$(mk_input 34 "$SANDBOX/repo" "$RL_DEFAULT")")
if [[ "$OUT" != *SIBLING-PRIMARY* && "$OUT" != *BUDDY-ROWS* && "$OUT" != *CAVEMAN* ]]; then
  pass "light: starts no primary, no Buddy rows, no caveman badge"
else
  fail "light: starts no primary, no Buddy rows, no caveman badge" "got: $OUT"
fi

# ── Test 3: removing the marker restores the composed display ──
light_off
OUT=$(render "$(mk_input 34 "$SANDBOX/repo" "$RL_DEFAULT")")
if [[ "$OUT" == *SIBLING-PRIMARY* && "$OUT" == *BUDDY-ROWS* && "$OUT" == *CAVEMAN* ]]; then
  pass "light: removing the marker restores the composed display"
else
  fail "light: removing the marker restores the composed display" "got: $OUT"
fi

# ── Test 4: stdin without rate_limits and no cache: no 5h/7d, no error text ──
new_sandbox; light_on
OUT=$(render "$(mk_input 34 "$SANDBOX/repo")")
expect "light: no rate_limits, no cache" "$(plain <<<"$OUT")" "test-model │ ctx 34% │ repo │ ⎇ main ✱1"

# ── Test 5: stdin without rate_limits and a fresh cache: figures from the cache ──
new_sandbox; light_on
printf '{"five_hour":{"utilization":40,"resets_at":"2030-01-01T00:00:00+00:00"},"seven_day":{"utilization":50,"resets_at":"2030-01-01T00:00:00+00:00"},"fetched_at":%s,"stale":false,"retry_after":0}\n' \
  "$(date +%s)" > "$CLAUDE_CONFIG_DIR/statusline-usage-cache.json"
OUT=$(render "$(mk_input 34 "$SANDBOX/repo")")
expect "light: no rate_limits, fresh cache" "$(plain <<<"$OUT")" "test-model │ ctx 34% │ 5h 40% │ 7d 50% │ repo │ ⎇ main ✱1"

# An empty current_dir falls back to the top-level cwd before project_dir.
new_sandbox; light_on
INPUT=$(mk_input 34 "" "$RL_DEFAULT" | jq --arg cwd "$SANDBOX/repo" \
  '.cwd = $cwd | .workspace.project_dir = "/other/project"')
OUT=$(render "$INPUT")
expect "light: empty current_dir falls back to cwd" "$(plain <<<"$OUT")" "test-model │ ctx 34% │ 5h 12% │ 7d 25% │ repo │ ⎇ main ✱1"

# POSIX names can contain literal backslashes and newlines.
new_sandbox; light_on
for name in 'feature\notes' $'feature\nnotes'; do
  new_repo "$SANDBOX/$name" feat
  OUT=$(render "$(mk_input 34 "$SANDBOX/$name" "$RL_DEFAULT")")
  expect "light: special characters in cwd $(printf %q "$name")" "$(plain <<<"$OUT")" \
    "test-model │ ctx 34% │ 5h 12% │ 7d 25% │ ${name//$'\n'/} │ ⎇ feat ✱1"
done

# ── Test 6: not a git repository: no branch part ──
new_sandbox; light_on; mkdir -p "$SANDBOX/norepo"
OUT=$(render "$(mk_input 34 "$SANDBOX/norepo" "$RL_DEFAULT")")
expect "light: not a git repository" "$(plain <<<"$OUT")" "test-model │ ctx 34% │ 5h 12% │ 7d 25% │ norepo"

# ── Test 7: detached HEAD ──
new_sandbox; light_on; git -C "$SANDBOX/repo" checkout -q --detach
OUT=$(render "$(mk_input 34 "$SANDBOX/repo" "$RL_DEFAULT")")
expect "light: detached HEAD" "$(plain <<<"$OUT")" "test-model │ ctx 34% │ 5h 12% │ 7d 25% │ repo │ ⎇ detached ✱1"

# ── Test 8: the codescout-active marker wins over the stdin directory ──
new_sandbox; light_on; new_repo "$SANDBOX/other" feat
mkdir -p "$CLAUDE_CONFIG_DIR/codescout-active"
printf '%s' "$SANDBOX/other" > "$CLAUDE_CONFIG_DIR/codescout-active/s1"
OUT=$(render "$(mk_input 34 "$SANDBOX/repo" "$RL_DEFAULT")")
expect "light: codescout-active marker wins" "$(plain <<<"$OUT")" "test-model │ ctx 34% │ 5h 12% │ 7d 25% │ other │ ⎇ feat ✱1"

# ── Test 9: a float percent rounds ──
new_sandbox; light_on
OUT=$(render "$(mk_input 34.6 "$SANDBOX/repo" "$RL_DEFAULT")")
expect "light: float percent rounds" "$(plain <<<"$OUT" | grep -o 'ctx [0-9]*%')" "ctx 35%"

# ── Test 10: colour thresholds, green below 60, yellow from 60, red from 85 ──
for pair in "59:32" "60:33" "85:31"; do
  pct="${pair%%:*}"; code="${pair##*:}"
  new_sandbox; light_on
  OUT=$(render "$(mk_input "$pct" "$SANDBOX/repo" "$RL_DEFAULT")")
  if [[ "$OUT" == *$'\033['"${code}m${pct}%"* ]]; then
    pass "light: ctx $pct% is colour $code"
  else
    fail "light: ctx $pct% is colour $code" "got: $(printf '%q' "$OUT")"
  fi
done

# ── Test 11: drawing never writes the git index (a lock would collide with an agent's git add) ──
new_sandbox; light_on
git -C "$SANDBOX/repo" add untracked.txt
git -C "$SANDBOX/repo" -c user.name=t -c user.email=t@t -c commit.gpgsign=false commit -q -m t
touch -d '2001-01-01' "$SANDBOX/repo/untracked.txt"   # stat-dirty: a plain git status rewrites the index
BEFORE=$(stat -c %i "$SANDBOX/repo/.git/index")
render "$(mk_input 34 "$SANDBOX/repo" "$RL_DEFAULT")" >/dev/null
expect "light: the redraw leaves the git index alone" "$(stat -c %i "$SANDBOX/repo/.git/index")" "$BEFORE"

# ── Test 12: a stale cache is marked with ~, as the primary script marks it ──
new_sandbox; light_on
printf '{"five_hour":{"utilization":40,"resets_at":"2030-01-01T00:00:00+00:00"},"seven_day":{"utilization":50,"resets_at":"2030-01-01T00:00:00+00:00"},"fetched_at":%s,"stale":true,"retry_after":0}\n' \
  "$(date +%s)" > "$CLAUDE_CONFIG_DIR/statusline-usage-cache.json"
OUT=$(render "$(mk_input 34 "$SANDBOX/repo")")
expect "light: stale cache shows ~ before 5h and 7d" "$(plain <<<"$OUT")" "test-model │ ctx 34% │ 5h ~40% │ 7d ~50% │ repo │ ⎇ main ✱1"

print_summary "statusline-light"
