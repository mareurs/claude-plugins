#!/usr/bin/env bash
# tests/test-sync-profiles.sh — scripts/sync-profiles.sh: the local half of a release.
# Seeds the caches, syncs Copilot and Codex, repoints the install records, checks parity — in that
# order, and stops at the first failure. Stub scripts stand in for the five it calls.
source "$(dirname "${BASH_SOURCE[0]}")/lib/fixtures.sh"

echo "── sync-profiles ──"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
H="$(mktemp -d)"; trap 'rm -rf "$H"' EXIT
S="$H/scripts"; LOG="$H/log"
mkdir -p "$S"; cp "$ROOT/scripts/sync-profiles.sh" "$S/sync-profiles.sh"
for n in bump-cache.sh sync-copilot.sh repoint-install-records.sh check-profile-parity.sh sync-codex.py; do
  printf '#!/usr/bin/env bash\necho "%s $* mkt=${MARKETPLACE:-}" >> "%s"\n[ "${FAIL_AT:-}" = "%s" ] && exit 1\nexit 0\n' "$n" "$LOG" "$n" > "$S/$n"
  chmod +x "$S/$n"
done
printf '#!/usr/bin/env bash\nexec bash "$@"\n' > "$H/python3"; chmod +x "$H/python3"   # sync-codex.py stub is a shell script
run() { : > "$LOG"; (cd "$H" && PATH="$H:$PATH" MARKETPLACE=mk "$@" ./scripts/sync-profiles.sh p 1.2.3 2>&1); }

out="$(run env)"; rc=$?
[ "$rc" = 0 ] && pass "all five steps pass: exit 0" || fail "all five steps pass: exit 0" "rc=$rc $out"
expected="bump-cache.sh p 1.2.3 mkt=mk
sync-copilot.sh p 1.2.3 mkt=mk
sync-codex.py p 1.2.3 --all-profiles mkt=mk
repoint-install-records.sh p 1.2.3 mkt=mk
check-profile-parity.sh p mkt=mk"
[ "$(cat "$LOG")" = "$expected" ] && pass "the steps run in order, with plugin and version, and MARKETPLACE reaches them" \
  || fail "the steps run in order, with plugin and version, and MARKETPLACE reaches them" "$(cat "$LOG")"

out="$(run env FAIL_AT=sync-codex.py)"; rc=$?
[ "$rc" != 0 ] && printf '%s' "$out" | grep -q 'Codex sync failed' && ! grep -q 'repoint' "$LOG" && pass "a failing Codex sync stops before the records are repointed" \
  || fail "a failing Codex sync stops before the records are repointed" "rc=$rc $(cat "$LOG")"

out="$(run env FAIL_AT=check-profile-parity.sh)"; rc=$?
[ "$rc" != 0 ] && printf '%s' "$out" | grep -q 'profile parity failed' && pass "a failing parity check fails the sync with its message" \
  || fail "a failing parity check fails the sync with its message" "rc=$rc $out"

out="$(run env FAIL_AT=bump-cache.sh)"; rc=$?
[ "$rc" != 0 ] && [ "$(wc -l < "$LOG")" = 1 ] && pass "a failing cache seed stops everything after it" || fail "a failing cache seed stops everything after it" "rc=$rc $(cat "$LOG")"

out="$(cd "$H" && ./scripts/sync-profiles.sh 2>&1)"; rc=$?
[ "$rc" != 0 ] && printf '%s' "$out" | grep -q 'usage' && pass "no arguments: a usage line" || fail "no arguments: a usage line" "rc=$rc $out"

print_summary "sync-profiles"
