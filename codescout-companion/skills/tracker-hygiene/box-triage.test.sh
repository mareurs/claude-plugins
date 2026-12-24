#!/usr/bin/env bash
# Test for box_triage.py: it shows the cited evidence, closes only with --apply, and writes nothing
# when a row is wrong. A fake `codescout` on PATH lists three live entries, records each `close`
# call with its reason, and refuses to close the entry `stuck`.
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
X="$SCRIPT_DIR/box_triage.py"
PASS=0; FAIL=0
pass() { echo "PASS: $1"; PASS=$((PASS+1)); }
fail() { echo "FAIL: $1 -- $2"; FAIL=$((FAIL+1)); }
has() { if grep -qF -- "$2" <<<"$3"; then pass "$1"; else fail "$1" "no '$2' in: $3"; fi; }
code() { if [ "$2" = "$3" ]; then pass "$1"; else fail "$1" "exit $3, wanted $2"; fi; }

TMP="$(mktemp -d "${TMPDIR:-/tmp}/box-triage-XXXXXX")"
trap 'rm -rf "$TMP"' EXIT
REPO="$TMP/repo"; BIN="$TMP/bin"; CALLS="$TMP/calls"; D="docs/boxes/codescout/recon"
mkdir -p "$REPO/$D" "$BIN"; : > "$CALLS"
printf 'one\nthe rule is here\nthree\n' > "$REPO/notes.md"
for k in alpha beta stuck; do printf -- '---\ntitle: Entry %s\n---\n' "$k" > "$REPO/$D/$k.md"; done
cat > "$BIN/codescout" <<EOF
#!/usr/bin/env bash
if [ "\$3" = list ]; then
  echo '{"entries":[{"key":"alpha","path":"$D/alpha.md"},{"key":"beta","path":"$D/beta.md"},{"key":"stuck","path":"$D/stuck.md"}]}'; exit 0
fi
[ "\$4" = stuck ] && { echo "NOT DONE — refused"; exit 2; }
echo "\$2 \$3 \$4 \$5 | \$(tr '\n' ' ')" >> "$CALLS"
EOF
chmod +x "$BIN/codescout"
export PATH="$BIN:$PATH"
T="$TMP/table.tsv"
run() { OUT="$(python3 "$X" "$REPO" codescout/recon "$T" "$@" 2>&1)"; RC=$?; }

# The dry run shows the cited line and the title of a cited entry, and closes nothing.
printf 'alpha\tdone\tnotes.md:2; [[beta]]\tLearned.\nbeta\tkeep\t-\tStill true.\n' > "$T"
run
code "dry run exits 0" 0 "$RC"
has "dry run prints the cited line" "notes.md:2 = the rule is here" "$OUT"
has "dry run prints the title of a cited entry" "[[beta]] = Entry beta" "$OUT"
has "dry run counts what the table leaves out" "1 to close, 1 to keep, 1 live entries not in the table" "$OUT"
[ -s "$CALLS" ] && fail "dry run closes nothing" "$(cat "$CALLS")" || pass "dry run closes nothing"

# --apply closes the row, leaves the kept one, and prints a commit command that names only its path.
run --apply
code "apply exits 0" 0 "$RC"
has "apply passes status, reason and evidence" "codescout/recon close alpha done | Learned.  Evidence: notes.md:2; [[beta]]" "$(cat "$CALLS")"
grep -q "close beta" "$CALLS" && fail "a kept entry is not closed" "$(cat "$CALLS")" || pass "a kept entry is not closed"
has "apply prints the commit command" "commit --pathspec-from-file=$TMP/table.paths" "$OUT"
[ "$(cat "$TMP/table.paths" 2>/dev/null)" = "$D/alpha.md" ] && pass "the path file holds only the closed entry" || fail "the path file holds only the closed entry" "$(cat "$TMP/table.paths" 2>&1)"

# One wrong row stops the whole table, with --apply too.
refused() { # name, table text, expected message
  : > "$CALLS"; printf 'alpha\tdone\t-\tFine.\n%b' "$2" > "$T"; run --apply
  code "$1: exits 2" 2 "$RC"; has "$1: names the row" "$3" "$OUT"
  [ -s "$CALLS" ] && fail "$1: closes nothing" "$(cat "$CALLS")" || pass "$1: closes nothing"
}
refused "a missing file" 'beta\tdone\tgone.md:1\tx\n' "beta: no file gone.md"
refused "a line past the end" 'beta\tdone\tnotes.md:9\tx\n' "beta: notes.md has 3 lines, not 9"
refused "an unknown cited entry" 'beta\tdone\t[[nobody]]\tx\n' "beta: no entry [[nobody]]"
refused "a key that is not live" 'ghost\tdone\t-\tx\n' "ghost: not a live entry of codescout/recon"
refused "a missing column" 'beta\tdone\tx\n' "line 2: 3 columns; needs 4"
refused "a key given twice" 'alpha\tdropped\t-\tx\n' "alpha: in the table more than once"
refused "promoted without a target" 'beta\tpromoted\t-\tx\n' "promote beta --to"

# A close that codescout refuses is reported, and the others still land.
printf 'stuck\tdone\t-\tx\nalpha\tdone\t-\ty\n' > "$T"; run --apply
code "a failed close exits 1" 1 "$RC"
has "a failed close is named" "stuck: NOT DONE — refused" "$OUT"
has "the other rows still close" "closed 1 of 2" "$OUT"

echo; echo "box-triage: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
