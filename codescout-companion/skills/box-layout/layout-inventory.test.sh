#!/usr/bin/env bash
# Test for layout_inventory.py: one survey row per flat tracker and bug file.
# The fixture is a git repo with commits backdated per file, a fake profile dir, and a
# `codescout` stub that exits 1 (so the script takes the heading-count path).
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
X="$SCRIPT_DIR/layout_inventory.py"
PASS=0; FAIL=0
pass() { echo "PASS: $1"; PASS=$((PASS+1)); }
fail() { echo "FAIL: $1 -- $2"; FAIL=$((FAIL+1)); }

TMP="$(mktemp -d "${TMPDIR:-/tmp}/layout-inventory-XXXXXX")"
trap 'rm -rf "$TMP"' EXIT
R="$TMP/repo"; P="$TMP/profile"; STUB="$TMP/stub"
mkdir -p "$R/docs/trackers/archive" "$R/docs/issues" "$R/docs/superpowers/specs" "$R/src" "$STUB"
printf '#!/bin/sh\nexit 1\n' > "$STUB/codescout"; chmod +x "$STUB/codescout"
export PATH="$STUB:$PATH"

SK="$P/plugins/cache/m/p/1.0/skills"
mkdir -p "$SK/s/references" "$SK/t"

ledger() { printf -- '---\nstatus: %s\n---\n# T\n\n## X-1 — a\n\ntext\n\n## X-2 — b\n\ntext\n' "$1"; }
ledger active > "$R/docs/trackers/old-ledger.md"
printf '# No status\n\ntext\n' > "$R/docs/trackers/no-status.md"
printf '# New\n\ntext\n' > "$R/docs/trackers/new-untracked.md"
printf '# Read\n\ntext\n' > "$R/docs/trackers/read-by-code.md"
printf '# Cited\n\ntext\n' > "$R/docs/trackers/cited-from-archive.md"
printf '# Owned\n\ntext\n' > "$R/docs/trackers/owned.md"
printf '# Skill read\n\ntext\n' > "$R/docs/trackers/skill-read.md"
printf '# Log\n\ntext\n' > "$R/docs/trackers/foo-session-log.md"
printf '# Young\n\ntext\n' > "$R/docs/trackers/young.md"
printf '# Old archived\n' > "$R/docs/trackers/archive/x.md"
printf 'See docs/trackers/cited-from-archive.md\n' >> "$R/docs/trackers/archive/x.md"
printf '# Index\n\ndocs/trackers/cited-from-archive.md\n' > "$R/docs/trackers/INDEX.md"
printf '# Spec\n\nread-by-code.md\n' > "$R/docs/superpowers/specs/s.md"
printf '// reads read-by-code.md\n' > "$R/src/app.ts"
printf -- '---\nstatus: Fixed\n---\n# a\n' > "$R/docs/issues/a.md"
printf -- '---\nstatus: fixed-verified — see x\n---\n# b\n' > "$R/docs/issues/b.md"
printf -- '---\nstatus: open\n---\n# c\n' > "$R/docs/issues/c.md"
printf -- '---\nstatus: template\n---\n# t\n' > "$R/docs/issues/t.md"
printf -- '---\nstatus: "Closed"\n---\n# q\n' > "$R/docs/issues/q.md"

printf 'owned.md is migrated here\n' > "$SK/s/references/migration.md"
printf -- '---\nname: s\ndescription: Use when owned.md exists\n---\n# S\n' > "$SK/s/SKILL.md"
printf -- '---\nname: t\ndescription: Use for t\n---\n# T\n\nRead skill-read.md first.\n' > "$SK/t/SKILL.md"

cd "$R" && git init -q . && git config user.email t@t && git config user.name t
commit_at() { # days_ago, paths...
  local d="$1"; shift
  local when; when="$(date -u -d "$d days ago" +%Y-%m-%dT12:00:00Z)"
  git add -- "$@"
  GIT_AUTHOR_DATE="$when" GIT_COMMITTER_DATE="$when" git commit -q -m "c" -- "$@"
}
commit_at 100 docs/trackers/old-ledger.md docs/trackers/no-status.md docs/trackers/read-by-code.md \
  docs/trackers/cited-from-archive.md docs/trackers/owned.md docs/trackers/skill-read.md \
  docs/trackers/archive/x.md docs/trackers/INDEX.md docs/superpowers/specs/s.md src/app.ts \
  docs/issues/a.md docs/issues/b.md docs/issues/c.md docs/issues/t.md docs/issues/q.md
commit_at 30 docs/trackers/foo-session-log.md docs/trackers/young.md
cd "$TMP"

JSON="$(python3 "$X" "$R" --profile-dir "$P" --json 2>&1)"; RC=$?
[ "$RC" = 0 ] && pass "exit 0 on a readable repo" || fail "exit code" "$RC $JSON"
echo "$JSON" | python3 -c 'import json,sys; json.load(sys.stdin)' 2>/dev/null \
  && pass "--json output parses" || fail "--json parse" "$JSON"

# q <name> <key> -> prints the value of key for the row of docs/<dir>/<name>.md
q() {
  echo "$JSON" | python3 -c '
import json, sys
rows = {r["path"]: r for r in json.load(sys.stdin)}
r = rows.get(sys.argv[1])
print("MISSING" if r is None else json.dumps(r.get(sys.argv[2]), sort_keys=True))' "$1" "$2"
}
check() { # path key expected
  local got; got="$(q "$1" "$2")"
  [ "$got" = "$3" ] && pass "$1 $2 == $3" || fail "$1 $2" "got $got, want $3"
}

T=docs/trackers
check $T/old-ledger.md archive '"idle-no-reader"'
check $T/old-ledger.md records 2
check $T/old-ledger.md shape '"ledger"'
check $T/old-ledger.md status '"active"'
check $T/old-ledger.md statuses '{}'
check $T/old-ledger.md days_idle 100
check $T/no-status.md archive '"idle-no-reader"'
check $T/no-status.md status null
check $T/no-status.md shape '"document"'
check $T/no-status.md records null
check $T/new-untracked.md last_touch '"untracked"'
check $T/new-untracked.md archive null
check $T/new-untracked.md days_idle 0
check $T/read-by-code.md readers '["src/app.ts"]'
check $T/read-by-code.md archive null
check $T/cited-from-archive.md readers '[]'
check $T/cited-from-archive.md archive '"idle-no-reader"'
check $T/owned.md readers '[]'
check $T/owned.md archive '"idle-no-reader"'
check $T/skill-read.md readers '["skill:plugins/cache/m/p/1.0/skills/t/SKILL.md"]'
check $T/skill-read.md archive null
check $T/foo-session-log.md shape '"session-log"'
check $T/foo-session-log.md archive '"idle-no-reader"'
check $T/young.md archive null
check docs/issues/a.md shape '"bug-file"'
check docs/issues/a.md records null
check docs/issues/a.md statuses '{"fixed": 1}'
check docs/issues/a.md archive '"terminal-status"'
check docs/issues/b.md statuses '{"fixed-verified": 1}'
check docs/issues/b.md archive '"terminal-status"'
check docs/issues/q.md archive '"terminal-status"'
check docs/issues/c.md archive null
check docs/issues/t.md archive null
check docs/superpowers/specs/s.md path MISSING
check $T/archive/x.md path MISSING

TSV="$(python3 "$X" "$R" --profile-dir "$P" 2>&1)"
HDR="$(printf 'path\tshape\trecords\tstatuses\tstatus\tlast_touch\tdays_idle\treaders\tarchive')"
[ "$(echo "$TSV" | head -1)" = "$HDR" ] && pass "TSV header" || fail "TSV header" "$(echo "$TSV" | head -1)"
echo "$TSV" | grep -q "^$T/read-by-code.md	" && pass "TSV has a row" || fail "TSV row" "$TSV"

python3 "$X" >/dev/null 2>&1; [ "$?" = 2 ] && pass "no argument exits 2" || fail "no argument" "not 2"

# A codescout that answers: records and statuses come from its JSON.
cat > "$STUB/codescout" <<'SH'
#!/bin/sh
cat <<'J'
{"sources":[{"path":"x","records":[{"raw_status":"Open — maybe"},{"raw_status":"fixed"},{"raw_status":null}]}]}
J
SH
JSON="$(python3 "$X" "$R" --profile-dir "$P" --json 2>&1)"
check $T/old-ledger.md records 3
check $T/old-ledger.md statuses '{"fixed": 1, "none": 1, "open": 1}'
check docs/issues/c.md records null

echo; echo "$PASS passed, $FAIL failed"; [ "$FAIL" = 0 ]
