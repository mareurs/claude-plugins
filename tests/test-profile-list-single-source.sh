#!/bin/bash
# tests/test-profile-list-single-source.sh — scripts/lib-profiles.sh
#
# Release scripts share the checkout's profile roster and single-profile fallback.
source "$(dirname "${BASH_SOURCE[0]}")/lib/fixtures.sh"

echo "── profile-list-single-source ──"
SCRIPTS="$(cd "$(dirname "${BASH_SOURCE[0]}")/../scripts" && pwd)"

LIB="$SCRIPTS/lib-profiles.sh"
if [ ! -f "$LIB" ]; then
  fail "scripts/lib-profiles.sh exists" "missing"
else
  pass "scripts/lib-profiles.sh exists"
  fixture="$(mktemp -d)"
  trap 'rm -rf "$fixture"' EXIT
  mkdir "$fixture/scripts"
  cp "$LIB" "$fixture/scripts/"
  if [ -f "$SCRIPTS/profile_paths.py" ]; then cp "$SCRIPTS/profile_paths.py" "$fixture/scripts/"; fi
  unset CLAUDE_PROFILES CLAUDE_CONFIG_DIR
  read_profiles() {
    HOME=/h bash -c 'source "$1" && printf "%s\n" "${PROFILES[@]}"' _ "$fixture/scripts/lib-profiles.sh"
  }
  got="$(read_profiles)"
  if [ "$got" = /h/.claude ]; then pass "missing .env uses one default profile"
  else fail "missing .env uses one default profile" "got: $got"; fi
  printf '%s\n' 'CLAUDE_PROFILES=["~/.claude","~/second profile","/somewhere/profile"]' > "$fixture/.env"
  got="$(read_profiles)"
  want="$(printf '%s\n' /h/.claude '/h/second profile' /somewhere/profile)"
  if [ "$got" = "$want" ]; then pass "local .env supplies the full roster"
  else fail "local .env supplies the full roster" "got: $got"; fi
  got="$(CLAUDE_PROFILES='["/test/override"]' read_profiles)"
  if [ "$got" = /test/override ]; then pass "explicit roster overrides .env"
  else fail "explicit roster overrides .env" "got: $got"; fi
  printf '%s\n' 'CLAUDE_PROFILES=invalid' > "$fixture/.env"
  if read_profiles >/dev/null 2>&1; then fail "invalid roster fails instead of silently falling back"
  else pass "invalid roster fails instead of silently falling back"; fi
fi

# Each script must read the list from the library, and must not assign its own.
for s in release.sh bump-cache.sh check-profile-parity.sh repoint-install-records.sh; do
  if grep -q 'lib-profiles.sh' "$SCRIPTS/$s"; then pass "$s sources lib-profiles.sh"
  else fail "$s sources lib-profiles.sh" "no source line"; fi
  if grep -qE '^(PROFILES=|for PROFILE in ~/)' "$SCRIPTS/$s"; then
    fail "$s keeps no private profile list" "$(grep -nE '^(PROFILES=|for PROFILE in ~/)' "$SCRIPTS/$s" | head -1)"
  else pass "$s keeps no private profile list"; fi
done

print_summary "profile-list-single-source"
