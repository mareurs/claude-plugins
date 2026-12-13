#!/usr/bin/env bash
# Test for layout_changes.py: layout changes (collection readmes renamed, added, deleted)
# since the last layout plan or record. Plain git repos, no codescout binary.
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
X="$SCRIPT_DIR/layout_changes.py"
PASS=0; FAIL=0
pass() { echo "PASS: $1"; PASS=$((PASS+1)); }
fail() { echo "FAIL: $1 -- $2"; FAIL=$((FAIL+1)); }

TMP="$(mktemp -d "${TMPDIR:-/tmp}/layout-changes-XXXXXX")"
trap 'rm -rf "$TMP"' EXIT
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null

PLAN="docs/boxes/runtime/runtime/2026-12-13-box-layout-2026-12-13.md"

new_repo() { R="$TMP/$1"; mkdir -p "$R"; git -C "$R" init -q -b main; }
put() { mkdir -p "$(dirname "$R/$1")"; printf '%s\n' "${2:-x}" > "$R/$1"; }
commit() { git -C "$R" add -A && git -C "$R" commit -q -m "$1"; }
run() { python3 "$X" "$R" --json; }
# jq-free JSON access
py() { python3 -c "import json,sys; d=json.load(sys.stdin); $1"; }
check() { # name, python expression over d (must be truthy)
  local out; out="$(run)"
  if echo "$out" | py "sys.exit(0 if ($2) else 1)" 2>/dev/null; then pass "$1"; else fail "$1" "$out"; fi
}

# 1. no plan file
new_repo none; put README.md; commit init
check "no plan file: mark null, no changes" "d['mark'] is None and d['changes'] == []"

# 2. plan present but never committed
new_repo untracked; put README.md; commit init
put docs/boxes/knowledge/debug/readme.md "a"; commit "debug box"
put "$PLAN" "plan"
mv "$R/docs/boxes/knowledge/debug" "$R/docs/boxes/knowledge/debug2"
check "test_uncommitted_plan_gives_no_history" "d['mark'] is None and d['changes'] == []"

# 3. move into a new box in one commit
new_repo move; put README.md; commit init
put docs/boxes/knowledge/debug/readme.md "debug rule"; put docs/boxes/knowledge/readme.md "box"; commit "boxes"
put "$PLAN" "plan"; commit "plan"
MARK="$(git -C "$R" rev-parse HEAD)"
mkdir -p "$R/docs/boxes/system"
git -C "$R" mv docs/boxes/knowledge/debug docs/boxes/system/debug
put docs/boxes/system/readme.md "new box"; commit "move debug into system"
check "test_move_into_new_box_is_one_change" \
  "d['mark'] == '$MARK' and len(d['changes']) == 1 and d['changes'][0]['target'] == 'mv:system/debug' and d['changes'][0]['source'] == 'knowledge/debug' and d['changes'][0]['subject'] == 'move debug into system' and len(d['changes'][0]['date']) == 10"

# 4. rename within a box
new_repo rename; put README.md; commit init
put docs/boxes/context-engineering/architecture/readme.md "arch"; commit "boxes"
put "$PLAN" "plan"; commit "plan"
git -C "$R" mv docs/boxes/context-engineering/architecture docs/boxes/context-engineering/composition
commit "rename"
check "test_rename_within_a_box_is_a_move" \
  "len(d['changes']) == 1 and d['changes'][0]['target'] == 'mv:context-engineering/composition' and d['changes'][0]['source'] == 'context-engineering/architecture'"

# 5. new collections (with and without template), deleted, skill collection, edit
new_repo mixed; put README.md; commit init
put docs/boxes/old/gone/readme.md "gone"; put docs/boxes/old/kept/readme.md "kept"; commit "boxes"
put "$PLAN" "plan"; commit "plan"
put docs/boxes/quality/probes/readme.md $'---\ntemplate: probes\n---\nrule'; commit "add probes"
put docs/boxes/quality/plain/readme.md "no frontmatter"; commit "add plain"
git -C "$R" rm -q docs/boxes/old/gone/readme.md; commit "delete gone"
put docs/boxes/codescout/hygiene/readme.md $'---\ntemplate: hygiene\n---\nrule'; commit "skill collection"
put docs/boxes/old/kept/readme.md "edited"; commit "edit only"
check "new with template" "any(c['target'] == 'new:probes quality/probes' and c['source'] == 'quality/probes' for c in d['changes'])"
check "new without template is unknown" "any(c['target'] == 'new:unknown quality/plain' for c in d['changes'])"
check "deleted readme is archive" "any(c['target'] == 'archive' and c['source'] == 'old/gone' for c in d['changes'])"
check "skill collection and edits make no change, order oldest first" \
  "[c['source'] for c in d['changes']] == ['quality/probes', 'quality/plain', 'old/gone']"

# 6. a later commit under the layout collection moves the mark
put docs/boxes/codescout/layout/2026-12-14-record.md "record"; commit "layout record"
MARK2="$(git -C "$R" rev-parse HEAD)"
check "later layout record moves the mark" "d['mark'] == '$MARK2' and d['changes'] == []"
put docs/boxes/quality/after/readme.md "after"; commit "after the record"
check "only changes after the new mark" "[c['source'] for c in d['changes']] == ['quality/after']"

# 7. usage
python3 "$X" "$R" >/dev/null 2>&1; rc=$?
[ "$rc" = 2 ] && pass "no --json is a usage error (exit 2)" || fail "usage exit" "rc=$rc"

echo "$PASS passed, $FAIL failed"
[ "$FAIL" = 0 ]
