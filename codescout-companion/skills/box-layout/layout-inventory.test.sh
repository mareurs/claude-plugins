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

SK="$P/plugins/cache/m/p/1.0/skills"; SKOLD="$P/plugins/cache/m/p/0.9/skills"
mkdir -p "$SK/s/references" "$SK/t" "$SKOLD/u"
# Only version 1.0 is installed; 0.9 is a stale cache entry.
printf '{"version":2,"plugins":{"p@m":[{"scope":"user","installPath":"%s"}]}}\n' "$P/plugins/cache/m/p/1.0" > "$P/plugins/installed_plugins.json"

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
printf -- '---\nstatus: template\n---\n# Template\n' > "$R/docs/trackers/_TEMPLATE.md"
printf '# P\n\n### U-1 — a\n\ntext\n\n#### U-2 — b\n\n#### U-N — template\n' > "$R/docs/trackers/h3-ledger.md"
printf '# P\n\n##### U-1 — a\n\ntext\n' > "$R/docs/trackers/h5-doc.md"
printf '# P\n\n```\n### U-1 — a\n```\n' > "$R/docs/trackers/fenced-doc.md"
for n in migrating uninst ab dot nonascii-target g1 locked; do printf '# %s\n\ntext\n' "$n" > "$R/docs/trackers/$n.md"; done
printf '# glob\n' > "$R/docs/trackers/g[1].md"   # never committed
printf 'cab.md\nab.md-old\nx-ab.md\ndata.md\n' > "$R/src/tok.ts"
printf 'see dot.md.\n' > "$R/src/dot.ts"
printf 'nonascii-target.md\n' > "$R/docs/trackers/archive/ä.md"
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
printf -- '---\nname: t\ndescription: Use for t\n---\n# T\n\nRead skill-read.md first.\nIf docs/trackers/migrating.md exists, read references/migration.md\nsee data.md\n' > "$SK/t/SKILL.md"
printf -- '---\nname: u\ndescription: Use for u\n---\n# U\n\nRead uninst.md first.\n' > "$SKOLD/u/SKILL.md"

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
  docs/issues/a.md docs/issues/b.md docs/issues/c.md docs/issues/t.md docs/issues/q.md \
  docs/trackers/_TEMPLATE.md docs/trackers/migrating.md docs/trackers/uninst.md docs/trackers/ab.md \
  docs/trackers/dot.md docs/trackers/nonascii-target.md docs/trackers/g1.md docs/trackers/locked.md \
  src/tok.ts src/dot.ts docs/trackers/archive/ä.md
commit_at 30 docs/trackers/foo-session-log.md docs/trackers/young.md
cd "$TMP"
IS_ROOT=0; [ "$(id -u)" = 0 ] && IS_ROOT=1
[ "$IS_ROOT" = 0 ] && chmod 000 "$R/docs/trackers/locked.md"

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
check $T/no-status.md bytes "$(wc -c < "$R/$T/no-status.md" | tr -d ' ')"
check docs/issues/a.md bytes "$(wc -c < "$R/docs/issues/a.md" | tr -d ' ')"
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
check $T/h3-ledger.md shape '"ledger"'
check $T/h3-ledger.md records 2
check $T/h5-doc.md shape '"document"'
check $T/h5-doc.md records null
check $T/fenced-doc.md shape '"document"'
check $T/_TEMPLATE.md status '"template"'
check $T/_TEMPLATE.md days_idle 100
check $T/_TEMPLATE.md readers '[]'
check $T/_TEMPLATE.md archive null
check $T/migrating.md readers '[]'
check $T/migrating.md archive '"idle-no-reader"'
check $T/uninst.md readers '[]'
check $T/uninst.md archive '"idle-no-reader"'
check $T/ab.md readers '[]'
check $T/ab.md archive '"idle-no-reader"'
check $T/dot.md readers '["src/dot.ts"]'
check $T/nonascii-target.md readers '[]'
check $T/nonascii-target.md archive '"idle-no-reader"'
check "$T/g[1].md" last_touch '"untracked"'
check $T/g1.md last_touch "\"$(date -u -d '100 days ago' +%Y-%m-%d)\""
if [ "$IS_ROOT" = 0 ]; then
  check $T/locked.md path MISSING
  pass "an unreadable source is skipped and the run still exits 0"
fi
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
HDR="$(printf 'path\tshape\trecords\tbytes\tstatuses\tstatus\tlast_touch\tdays_idle\treaders\tarchive\tdefects')"
[ "$(echo "$TSV" | head -1)" = "$HDR" ] && pass "TSV header" || fail "TSV header" "$(echo "$TSV" | head -1)"
echo "$TSV" | grep -q "^$T/read-by-code.md	" && pass "TSV has a row" || fail "TSV row" "$TSV"

python3 "$X" >/dev/null 2>&1; [ "$?" = 2 ] && pass "no argument exits 2" || fail "no argument" "not 2"

# Fallback: with no usable install record the whole plugin cache is scanned.
OLDSKILL='["skill:plugins/cache/m/p/0.9/skills/u/SKILL.md"]'
P2="$TMP/p2"; cp -r "$P" "$P2"; rm "$P2/plugins/installed_plugins.json"
JSON="$(python3 "$X" "$R" --profile-dir "$P2" --json 2>&1)"
check $T/uninst.md readers "$OLDSKILL"
check $T/uninst.md archive null
check $T/skill-read.md readers '["skill:plugins/cache/m/p/1.0/skills/t/SKILL.md"]'
check $T/migrating.md readers '[]'
P3="$TMP/p3"; cp -r "$P2" "$P3"; echo '{bad' > "$P3/plugins/installed_plugins.json"
JSON="$(python3 "$X" "$R" --profile-dir "$P3" --json 2>&1)"
check $T/uninst.md readers "$OLDSKILL"

# A relative installPath is read against the profile dir.
P4="$TMP/p4"; cp -r "$P2" "$P4"
printf '{"version":2,"plugins":{"p@m":[{"installPath":"plugins/cache/m/p/1.0"}]}}\n' > "$P4/plugins/installed_plugins.json"
JSON="$(python3 "$X" "$R" --profile-dir "$P4" --json 2>&1)"
check $T/skill-read.md readers '["skill:plugins/cache/m/p/1.0/skills/t/SKILL.md"]'
check $T/uninst.md readers '[]'

# A skill file that cannot be read gives no archive verdict.
if [ "$IS_ROOT" = 0 ]; then
  chmod 000 "$P4/plugins/cache/m/p/1.0/skills/t/SKILL.md"
  JSON="$(python3 "$X" "$R" --profile-dir "$P4" --json 2>&1)"
  check $T/old-ledger.md archive null
  check $T/old-ledger.md records 2
fi

# A failed repo search gives no archive verdict; readers stay what succeeded (skills).
GITFAIL="$TMP/gitfail"; mkdir -p "$GITFAIL"; REALGIT="$(command -v git)"
printf '#!/bin/sh\nfor a in "$@"; do [ "$a" = grep ] && exit 2; done\nexec %s "$@"\n' "$REALGIT" > "$GITFAIL/git"; chmod +x "$GITFAIL/git"
JSON="$(PATH="$GITFAIL:$PATH" python3 "$X" "$R" --profile-dir "$P" --json 2>&1)"
check $T/old-ledger.md archive null
check $T/skill-read.md readers '["skill:plugins/cache/m/p/1.0/skills/t/SKILL.md"]'
check docs/issues/a.md archive '"terminal-status"'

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

# last_touch is the last work on a file, not its last commit: the newest of the commit that added it,
# the last commit that touched at most 5 tracker or bug files, and a date in its text that is not
# later than its last commit. `defects` names what no parser reads and an edit nobody committed.
W="$TMP/work"; mkdir -p "$W/docs/trackers/archive" "$W/docs/issues"
ago() { date -u -d "$1 days ago" +%Y-%m-%d; }
cat > "$TMP/work.py" <<'PY'
import sys
root, d60, d3 = sys.argv[1:4]
F = "`" * 3
def w(name, text): open(f"{root}/docs/{name}", "w").write(text)
for n in ("bulk-only", "worked", "dated-session-log", "future", "fenced-date", "bad-date", "b1", "b2"):
    w(f"trackers/{n}.md", f"# {n}\n\ntext\n")
w("trackers/dated-session-log.md", f"# Log\n\n## F-1 — a\n\n**Observed:** {d60}, a run\n")
w("trackers/future.md", f"# Future\n\nLook again on 2999-01-01 or {d3}.\n")
w("trackers/fenced-date.md", f"---\nupdated: {d60}\n---\n# Fenced\n\n{F}\n{d60}\n{F}\n")
w("trackers/bad-date.md", f"# Bad\n\n{d60[:8]}39, v1{d60} and {d60}9\n")
w("trackers/cites.md", f"# Cites\n\nSee {d60}-a-bug.md, docs/{d60}.md and box/{d60}-an-entry\n")
w("trackers/rule.md", f"---\n\nText.## F-1 — a\n\n---\n\n## F-2 — b\n")
w("trackers/front.md", "---\nstatus: active\n---\n# Front\n\none\\n## F-2 — b\n")
w("trackers/item.md", f"# Item\n\n- {F}sh\n  end.## F-7 — x\n  {F}\n\none.## F-2 — b\n")
w('trackers/quo"te.md', "# Quote\n\ntext\n")
w("trackers/broken.md", "# Broken\n\nFirst part.## F-2 — glued\n\none.\\n\\n**Impact:** two\n\n## F-3 — a\\n\\nB\n")
w("trackers/clean.md", "# Clean\n\nA span `x.## Y` and `\\n**Z**`, C# and #12, a path C:\\new\n"
  "\n## Path C:\\new\\notes\n\nTwo ticks ``x.## Y ` z``, wait...# no, a.## b\n\n- item\n\n"
  f"  {F}\n  end.## F-8 — indented\n  {F}\n"
  f"\n{F}\nend.## F-9 — in a fence\\n**no**\n{F}\n\ngrep prints 25:## MCP\n")
PY
python3 -I "$TMP/work.py" "$W" "$(ago 60)" "$(ago 3)"
git -C "$W" init -q . && git -C "$W" config user.email t@t && git -C "$W" config user.name t
wcommit() { # days_ago, paths...
  local when="$(ago "$1")T12:00:00Z"; shift
  git -C "$W" add -- "$@" && GIT_AUTHOR_DATE="$when" GIT_COMMITTER_DATE="$when" git -C "$W" commit -qm c -- "$@"
}
wcommit 100 docs
echo more >> "$W/docs/trackers/worked.md"; wcommit 50 docs/trackers/worked.md
printf '# Born in a bulk commit\n\n%s\n' "$(ago 90)" > "$W/docs/trackers/born.md"
for f in "$W"/docs/trackers/*.md; do printf '\nrecipe\n' >> "$f"; done
wcommit 10 docs
echo edit >> "$W/docs/trackers/b1.md"
echo edit >> "$W/docs/trackers/b2.md"; git -C "$W" add docs/trackers/b2.md
printf '# New\n' > "$W/docs/trackers/new.md"
JSON="$(python3 "$X" "$W" --profile-dir "$P" --json 2>&1)"
check $T/bulk-only.md days_idle 100
check $T/bulk-only.md archive '"idle-no-reader"'
check $T/worked.md days_idle 50
check $T/worked.md last_touch "\"$(ago 50)\""
check $T/dated-session-log.md days_idle 60
check $T/future.md days_idle 100
check $T/fenced-date.md days_idle 100
check $T/bad-date.md days_idle 100
check $T/born.md days_idle 10
check $T/cites.md days_idle 100
check $T/rule.md defects '["line 3"]'
check $T/front.md defects '["line 6"]'
check $T/item.md defects '["line 7"]'
check "$T/quo\"te.md" days_idle 100
check $T/b1.md defects '["uncommitted"]'
check $T/b1.md days_idle 0
check $T/b1.md archive null
check $T/b2.md defects '["uncommitted"]'
check $T/worked.md defects '[]'
check $T/new.md last_touch '"untracked"'
check $T/new.md defects '[]'
check $T/broken.md defects '["line 3", "line 5", "line 7"]'
check $T/clean.md defects '[]'

# The limit is 5 files, archive folders included; a merge can hold work; a date of the last commit's
# own day counts; REPO can be a subfolder of the git repository.
V="$TMP/mono"; W="$V/sub"; mkdir -p "$W/docs/trackers/archive"
for n in five six merged today p1 p2 p3 p4; do printf '# %s\n\ntext\n' "$n" > "$W/docs/trackers/$n.md"; done
printf '# old\n' > "$W/docs/trackers/archive/o.md"
git -C "$V" init -q -b main . && git -C "$V" config user.email t@t && git -C "$V" config user.name t
wcommit 100 docs
for n in five p1 p2 p3 p4; do echo x >> "$W/docs/trackers/$n.md"; done; wcommit 40 docs
for n in six p1 p2 p3 p4; do echo x >> "$W/docs/trackers/$n.md"; done; echo x >> "$W/docs/trackers/archive/o.md"; wcommit 30 docs
git -C "$V" checkout -q -b side HEAD~1; echo s > "$V/side.txt"; git -C "$V" add side.txt; git -C "$V" commit -qm s
git -C "$V" checkout -q main; git -C "$V" merge -q --no-ff --no-commit side
echo m >> "$W/docs/trackers/merged.md"; git -C "$V" add -A
WHEN="$(ago 20)T12:00:00Z"; GIT_AUTHOR_DATE="$WHEN" GIT_COMMITTER_DATE="$WHEN" git -C "$V" commit -qm merge
for f in "$W"/docs/trackers/*.md; do echo y >> "$f"; done; ago 10 >> "$W/docs/trackers/today.md"; wcommit 10 docs
echo z >> "$W/docs/trackers/p1.md"
JSON="$(python3 "$X" "$W" --profile-dir "$P" --json 2>&1)"
check $T/five.md days_idle 40
check $T/six.md days_idle 100
check $T/merged.md days_idle 20
check $T/today.md days_idle 10
check $T/p1.md defects '["uncommitted"]'

# When git cannot say which files hold an edit, no idle file is proposed for the archive.
printf '#!/bin/sh\nfor a in "$@"; do [ "$a" = diff ] && exit 128; done\nexec %s "$@"\n' "$REALGIT" > "$GITFAIL/git"
JSON="$(PATH="$GITFAIL:$PATH" python3 "$X" "$W" --profile-dir "$P" --json 2>&1)"
check $T/six.md days_idle 100
check $T/six.md archive null

echo; echo "$PASS passed, $FAIL failed"; [ "$FAIL" = 0 ]
