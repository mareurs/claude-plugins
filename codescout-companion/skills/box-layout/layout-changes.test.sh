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

# 8. fix round 1
# 8a. move plus a readme edit in one commit (git reports D + A) is one mv
new_repo moveedit; put README.md; commit init
put docs/boxes/k/debug/readme.md "debug rule"; commit "boxes"
put "$PLAN" "plan"; commit "plan"
mkdir -p "$R/docs/boxes/s/debug"; git -C "$R" rm -q docs/boxes/k/debug/readme.md
put docs/boxes/s/debug/readme.md $'---\ntemplate: notes\n---\ncompletely different words'; commit "move and edit"
check "test_move_plus_edit_pairs_as_mv" \
  "len(d['changes']) == 1 and d['changes'][0]['source'] == 'k/debug' and d['changes'][0]['target'] == 'mv:s/debug'"
# 8b. a rename with one side at collection level
new_repo halfrename; put README.md; commit init
put docs/boxes/a/b/readme.md "rule"; put docs/boxes/c/d/readme.md "rule two"; commit "boxes"
put "$PLAN" "plan"; commit "plan"
git -C "$R" mv docs/boxes/a/b/readme.md docs/boxes/a/readme.md
mkdir -p "$R/docs/boxes/c/d/x"; git -C "$R" mv docs/boxes/c/d/readme.md docs/boxes/c/d/x/readme.md
commit "half renames"
check "test_rename_with_one_collection_side" \
  "[(c['source'], c['target']) for c in d['changes']] == [('a/b', 'archive'), ('c/d', 'archive')]"
# 8c. non-ASCII path
new_repo ascii; put README.md; commit init
put "$PLAN" "plan"; commit "plan"
put "docs/boxes/quality/séance/readme.md" "r"
commit "non-ascii collection"
check "test_non_ascii_collection_is_listed" "[c['source'] for c in d['changes']] == ['quality/séance']"
# 8d. not a repository
python3 "$X" "$TMP" --json >/dev/null 2>"$TMP/err"; rc=$?
{ [ "$rc" = 2 ] && [ -s "$TMP/err" ]; } && pass "test_bad_repo_path_exits_2_with_reason" || fail "bad repo path" "rc=$rc"

# 9. final-review fixes
# 9a. a root-ledger entry whose key holds -box-layout- is not a plan: it must not move the mark
new_repo ledgerkey; put README.md; commit init
put docs/boxes/knowledge/a/readme.md "a"; commit "boxes"
put "$PLAN" "plan"; commit "plan"
mkdir -p "$R/docs/boxes/system"
git -C "$R" mv docs/boxes/knowledge/a docs/boxes/system/a
commit "hand move"
put docs/boxes/runtime/runtime/2026-12-20-run-box-layout-on-mrv-poc.md "a task, not a plan"; commit "task with box-layout in its key"
check "test_root_ledger_entry_with_box_layout_in_key_is_not_a_plan" \
  "[c['target'] for c in d['changes']] == ['mv:system/a']"
# 9b. a skill collection other than codescout/hygiene is never counted
new_repo recon; put README.md; commit init
put "$PLAN" "plan"; commit "plan"
put docs/boxes/codescout/recon/readme.md $'---\ntemplate: recon\n---\nrule'; commit "recon collection"
put docs/boxes/quality/real/readme.md "real"; commit "real collection"
check "test_codescout_recon_is_never_counted" "[c['source'] for c in d['changes']] == ['quality/real']"
# 9c. SKILL_COLLECTIONS equals the five collections that references/boxes.md names
BOXES="$SCRIPT_DIR/references/boxes.md"
LISTED="$(python3 - "$BOXES" <<'PY'
import re, sys
text = open(sys.argv[1]).read()
sec = text.split("## Unplanned changes", 1)[1]
line = next(l for l in sec.split("\n") if "It leaves out the collections of the skills" in l)
print(" ".join(sorted("codescout/" + m for m in re.findall(r"`codescout/([^`]+)`", line))))
PY
)"
CODE="$(python3 -c "
import importlib.util, sys
s = importlib.util.spec_from_file_location('lc', sys.argv[1]); m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
print(' '.join(sorted(m.SKILL_COLLECTIONS)))" "$X")"
[ -n "$LISTED" ] && [ "$LISTED" = "$CODE" ] && [ "$(echo "$LISTED" | wc -w)" = 5 ] \
  && pass "test_skill_collections_match_boxes_md" || fail "SKILL_COLLECTIONS vs boxes.md" "boxes.md: [$LISTED] code: [$CODE]"

# 7. usage
python3 "$X" "$R" >/dev/null 2>&1; rc=$?
[ "$rc" = 2 ] && pass "no --json is a usage error (exit 2)" || fail "usage exit" "rc=$rc"

echo "$PASS passed, $FAIL failed"
[ "$FAIL" = 0 ]
