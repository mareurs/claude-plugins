#!/usr/bin/env bash
# Test for d16_collections.py: the stale-entry detector of tracker-hygiene D16.
# A fake `codescout` on PATH answers `box --json` and `box <address> list --json` from a fixture.
# The fixture holds a stream with two entries past its own stale_after, a ledger whose entries are
# fresh, a ledger that falls back to the default of 30 days and to `created`, a collection of the
# box `codescout` (skipped), its `recon` collection (counted, its lessons not), a collection the root view marks as a problem (skipped, named on
# stderr), and a collection whose only entry has no date (never counted as stale).
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
X="$SCRIPT_DIR/d16_collections.py"
PASS=0; FAIL=0
pass() { echo "PASS: $1"; PASS=$((PASS+1)); }
fail() { echo "FAIL: $1 -- $2"; FAIL=$((FAIL+1)); }

TMP="$(mktemp -d "${TMPDIR:-/tmp}/d16-collections-XXXXXX")"
trap 'rm -rf "$TMP"' EXIT
REPO="$TMP/repo"; BIN="$TMP/bin"; mkdir -p "$REPO" "$BIN"

python3 -I - "$REPO" "$TMP/fixture" <<'PY'
import datetime, json, os, sys
repo, fx = sys.argv[1], sys.argv[2]
os.makedirs(fx)
today = datetime.date.today()
ago = lambda n: (today - datetime.timedelta(days=n)).isoformat()
cols = [
    # address, box, lifecycle, readme frontmatter lines, entries: (name, frontmatter lines)
    ("proj/old-stream", "proj", "stream", ["stale_after: 14d", "exit_when: every flat tracker is migrated"],
     [("a", [f"status_since: {ago(40)}"]), ("b", [f"status_since: {ago(20)}"]), ("c", [f"status_since: {ago(2)}"])]),
    ("proj/fresh", "proj", "ledger", ["stale_after: 30d"],
     [("a", [f"status_since: {ago(10)}"]), ("b", [f"created: {ago(10)}"])]),
    ("proj/default-30", "proj", "ledger", [],
     [("a", [f"created: {ago(45)}"])]),
    ("codescout/hygiene", "codescout", "stream", ["stale_after: 30d"],
     [("a", [f"status_since: {ago(100)}"])]),
    ("codescout/recon", "codescout", "stream", ["stale_after: 30d"],
     [("a", [f"status_since: {ago(35)}"]), ("lesson-b", [f"status_since: {ago(90)}"])]),
    ("proj/broken", "proj", "ledger", ["stale_after: 30d"], [("a", [f"status_since: {ago(90)}"])]),
    ("proj/no-date", "proj", "ledger", ["stale_after: 30d"], [("a", ["title: x"])]),
]
root = {"boxes": [], "collections": []}
for addr, box, life, readme, ents in cols:
    d = f"docs/boxes/{addr}"
    os.makedirs(f"{repo}/{d}")
    open(f"{repo}/{d}/readme.md", "w").write("---\nkind: collection\n" + "\n".join(readme) + "\n---\n\n# r\n")
    lst = {"shown": True, "key": addr, "entries": []}
    for name, fm in ents:
        p = f"{d}/2026-01-01-{name}.md"
        open(f"{repo}/{p}", "w").write("---\nkind: entry\nstatus: open\n" + "\n".join(fm) + "\n---\n\nbody\n")
        lst["entries"].append({"key": f"2026-01-01-{name}", "status": "open", "title": name, "path": p, "archived": False,
                               "kind": "lesson" if name.startswith("lesson") else "friction"})
    json.dump(lst, open(f"{fx}/{addr.replace('/', '__')}.json", "w"))
    root["collections"].append({"address": addr, "box": box, "key": addr.split("/")[1], "dir": d,
                                "lifecycle": life, "problem": "unreadable readme" if addr.endswith("broken") else None})
json.dump(root, open(f"{fx}/root.json", "w"))
PY

cat > "$BIN/codescout" <<EOF
#!/usr/bin/env bash
FX="$TMP/fixture"
if [ "\$1" = box ] && [ "\$2" = --json ]; then cat "\$FX/root.json"; exit 0; fi
if [ "\$1" = box ] && [ "\$3" = list ] && [ "\$4" = --json ]; then
  f="\$FX/\$(echo "\$2" | sed 's#/#__#g').json"; [ -f "\$f" ] && cat "\$f" && exit 0
fi
echo "fake codescout: unexpected args: \$*" >&2; exit 9
EOF
chmod +x "$BIN/codescout"

OUT="$(PATH="$BIN:$PATH" python3 "$X" "$REPO" 2>"$TMP/err")"; RC=$?
[ "$RC" = 1 ] && pass "exit 1 when a collection holds a stale entry" || fail "exit code" "$RC $OUT"
echo "$OUT" | grep -q "^proj/old-stream.*stream.*live 3.*stale 2 (>14d).*oldest 40d" \
  && pass "the stream counts its two entries past its own stale_after of 14 days" || fail "old-stream line" "$OUT"
echo "$OUT" | grep -q "exit_when: every flat tracker is migrated" \
  && pass "a stream's exit_when is printed for the operator to judge" || fail "exit_when" "$OUT"
echo "$OUT" | grep -q "^proj/default-30.*stale 1 (>30d).*oldest 45d" \
  && pass "no stale_after means 30 days, and created stands in for status_since" || fail "default-30 line" "$OUT"
echo "$OUT" | grep -q "proj/fresh" && fail "fresh listed" "$OUT" || pass "a ledger with fresh entries is not listed"
echo "$OUT" | grep -q "proj/no-date" && fail "no-date listed" "$OUT" || pass "an entry with no date is never counted as stale"
echo "$OUT" | grep -q "codescout/hygiene" && fail "box codescout listed" "$OUT" || pass "the other collections of the box codescout are skipped"
echo "$OUT" | grep -q "^codescout/recon.*stale 1 (>30d).*oldest 35d" \
  && pass "codescout/recon is listed, and an open lesson is never stale" || fail "recon line" "$OUT"
echo "$OUT" | grep -q "proj/broken" && fail "problem collection listed" "$OUT" || pass "a collection the root view marks as a problem is skipped"
grep -q "proj/broken" "$TMP/err" && pass "the skipped problem collection is named on stderr" || fail "stderr note" "$(cat "$TMP/err")"
[ "$(echo "$OUT" | head -1 | cut -f1)" = "proj/old-stream" ] && pass "the collection with the most stale entries comes first" || fail "order" "$OUT"

JSON="$(PATH="$BIN:$PATH" python3 "$X" "$REPO" --json 2>/dev/null)"
python3 -I -c '
import json, sys
rows = json.loads(sys.stdin.read())
by = {r["address"]: r for r in rows}
assert list(by) == ["proj/old-stream", "codescout/recon", "proj/default-30"], list(by)
r = by["proj/old-stream"]
assert (r["live"], r["stale"], r["stale_after_days"], r["oldest_days"]) == (3, 2, 14, 40), r
assert r["lifecycle"] == "stream" and r["exit_when"].startswith("every flat tracker"), r
' <<< "$JSON" && pass "--json carries the same rows with counts and exit_when" || fail "--json" "$JSON"

for a in proj/old-stream proj/default-30 codescout/recon; do rm "$REPO/docs/boxes/$a/"2026-*.md; python3 -I - "$TMP/fixture/${a/\//__}.json" <<'PY'
import json, sys
p = sys.argv[1]; d = json.load(open(p)); d["entries"] = []; json.dump(d, open(p, "w"))
PY
done
OUT="$(PATH="$BIN:$PATH" python3 "$X" "$REPO" 2>/dev/null)"; RC=$?
[ "$RC" = 0 ] && [ -z "$OUT" ] && pass "exit 0 and no output when nothing is stale" || fail "clean exit" "$RC $OUT"

python3 "$X" >/dev/null 2>&1; [ "$?" = 2 ] && pass "no argument prints usage and exits 2" || fail "usage" "exit not 2"

echo; echo "Results: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
