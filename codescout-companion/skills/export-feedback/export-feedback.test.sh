#!/usr/bin/env bash
# export-feedback.test.sh: the box export redacts unless the privacy-off marker file exists, exports raw with it,
# reads every box through the codescout CLI, and fails with a message that names the fix.
# A stub `codescout` on PATH serves the fixture, so the run is deterministic and needs no binary.
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
EXPORT="$HERE/export_feedback.py"

if ! command -v python3 >/dev/null 2>&1; then echo "SKIP: python3 not found"; exit 0; fi
if ! command -v git >/dev/null 2>&1; then echo "SKIP: git not found"; exit 0; fi

PASS=0; FAIL=0
ok()  { PASS=$((PASS + 1)); echo "  ok   $1"; }
bad() { FAIL=$((FAIL + 1)); echo "  FAIL $1"; }
has()   { if grep -qF -- "$2" "$1"; then ok "$3"; else bad "$3 (missing: $2)"; fi; }
lacks() { if grep -qF -- "$2" "$1"; then bad "$3 (leaked: $2)"; else ok "$3"; fi; }

TMP="$(mktemp -d "${TMPDIR:-/tmp}/export-feedback-test.XXXXXX")"
trap 'rm -rf "$TMP"' EXIT
REPO="$TMP/work/acme-repo"
HOMEDIR="$TMP/home/tester-kx"
BIN="$TMP/bin"
mkdir -p "$REPO" "$HOMEDIR" "$BIN" "$TMP/empty"
git -C "$REPO" init -q
git -C "$REPO" config user.name "Jane Q Tester"

# --- the stub codescout --------------------------------------------------------
cat > "$BIN/codescout" <<'PY'
#!/usr/bin/env python3
import json, os, sys
data = json.load(open(os.environ["STUB_DATA"]))
a = sys.argv[1:]
if a and a[-1] == "--json":
    a = a[:-1]
if a == ["box"] and "raw" in data:
    import time; time.sleep(data.get("sleep", 0)); print(data["raw"]); print("a log line", file=sys.stderr); sys.exit(0)
if a == ["box"] and "refused" in data:
    print(json.dumps(data["refused"])); sys.exit(2)
if a == ["box"]:
    print(json.dumps(data["index"])); sys.exit(0)
if len(a) >= 3 and a[0] == "box":
    key, verb = a[1], a[2]
    box = data["boxes"].get(key)
    if box is None or (box.get("fail_list") and verb == "list"):
        sys.exit(1)
    if verb == "list":
        print(json.dumps({"entries": [{k: e[k] for k in ("key", "title", "status", "kind")} for e in box["entries"]]}))
        sys.exit(0)
    if verb == "show":
        for e in box["entries"]:
            if e["key"] == a[3]:
                print(json.dumps(e)); sys.exit(0)
        sys.exit(1)
sys.exit(2)
PY
chmod +x "$BIN/codescout"

# --- the fixture -----------------------------------------------------------------
REPO="$REPO" DATA="$TMP/data.json" EMPTY="$TMP/empty.json" FRESH="$TMP/fresh.json" python3 -I - <<'PY'
import json, os
repo = os.environ["REPO"]
fence = "`" * 3
text1 = "\n".join([
    "**What happened:** reported by jane.doe@example.org, owners tester-kx, reviewed by Jane Q Tester.",
    "Session codescout:0f1e2d3c-4b5a-4968-8777-665544332211 hit it.",
    f"Repo file {repo}/src/guard.mjs and /home/tester-kx/notes.txt and /home/tester-kx/work/edproj/src/x.py.",
    "Also ~/work/edproj/src/y.py and /opt/acme-internal/app/main.py and the dir /opt/acme-internal/ too.",
    r"Windows C:\Users\jdoe\proj\a.txt and C:/Users/jdoe/proj/b.txt and WSL /mnt/c/Users/jdoe/proj/c.txt.",
    "Config ~/.claude-kat/settings.json and /home/tester-kx/.codex/config.toml but /home/tester-kx/work/.git/config.",
    "Transcript ~/.claude/projects/-home-tester-kx-work-acme-repo/abc.jsonl and branch fix/tester-kx-login.",
    fence + "js",
    "const SECRET_CODE_MARKER = 1;",
    fence,
    "Secrets: eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dBjftJeZ4CVPmB92K27uhbUJU1p1r_wW1gFWFOEjXk",
    "export DB_PASSWORD=hunter2hunter2 and api_key: abcd1234efgh5678 and token sk-abcdefghijklmnop1234.",
    "Header Authorization: Bearer abcdefghijklmnop12345678.",
    "Network: host 10.20.30.40 and db.internal.acme.corp and https://deploy:s3cr3tpass@git.example.org/x.git",
    "Kept: inline `symbols`, route GET /api/v1/users, https://github.com/org/repo, version 0.15.0, author: reviewer.",
])
text2 = "Text before the fence.\n" + fence + "\nUNCLOSED_MARKER stays unseen\n"
def entry(key, title, status, kind, text, **kw):
    d = dict(key=key, title=title, status=status, kind=kind, text=text, status_since="2026-11-24", archived=False)
    d.update(kw); return d
data = {
    "index": {"version": "0.15.0", "os": "linux x86_64",
              "collections": [{"key": k} for k in ("frictions", "bugs", "runtime", "broken")]},
    "boxes": {
        "frictions": {"entries": [entry("e1", f"plan drift in {repo}/src", "inbox", "friction", text1)]},
        "bugs": {"entries": [entry("e2", "an unclosed fence", "open", "bug", text2),
                             entry("e3", "an archived one", "wontfix", "bug", "old text", archived=True)]},
        "runtime": {"entries": [entry("e4", "a runtime fact", "open", "measurement", "plain runtime text")]},
        "broken": {"fail_list": True, "entries": []},
    },
}
json.dump(data, open(os.environ["DATA"], "w"))
json.dump({"index": {"version": "0.15.0", "os": "linux x86_64", "collections": []}, "boxes": {}}, open(os.environ["EMPTY"], "w"))
# A repository with no box: `codescout box --json` refuses with exit 2 and writes nothing.
json.dump({"refused": {"shown": False, "not_shown": "no boxes in this repository; the first write makes the root ledger: codescout box add"}, "boxes": {}}, open(os.environ["FRESH"], "w"))
PY

# $1 = privacy: "off" creates the marker file in the profile dir; anything else removes it;
# "env-off" leaves the marker out and sets the old CS_PRIVACY=off (it must change nothing).
# $2 = data file, rest = script args. Prints the script's stdout.
run() {
  local priv="$1" data="$2"; shift 2
  mkdir -p "$HOMEDIR/.claude"
  rm -f "$HOMEDIR/.claude/codescout-companion-privacy-off"
  [ "$priv" = off ] && : > "$HOMEDIR/.claude/codescout-companion-privacy-off"
  local old=(); [ "$priv" = env-off ] && old=(CS_PRIVACY=off)
  env -u CLAUDE_CONFIG_DIR -u CODEX_HOME "${old[@]}" STUB_DATA="$data" PATH="$BIN:$PATH" USER=tester-kx HOME="$HOMEDIR" python3 -I "$EXPORT" --project "$REPO" "$@"
}

echo "== privacy on"
ON="$TMP/on.md"
LINE="$(run on "$TMP/data.json" --out "$ON" 2>&1)"; RC=$?
[ "$RC" -eq 0 ] && ok "export exits 0" || bad "export exits 0 (rc=$RC: $LINE)"
case "$LINE" in *"Read it before you send it"*) ok "stdout line asks for a read-through";; *) bad "stdout line asks for a read-through: $LINE";; esac
has    "$ON" "- Privacy: on" "header says privacy on"
has    "$ON" "- Codescout: 0.15.0 (linux x86_64)" "header names version and os"
has    "$ON" "- Boxes: frictions, bugs, runtime, broken" "header lists every box from the CLI"
has    "$ON" "- Not read: box broken: list failed" "a failing box is reported, not fatal"
has    "$ON" "- Redacted:" "header counts the redactions"
has    "$ON" "## runtime (1)" "a box the old code never read is exported"
has    "$ON" "an archived one" "archived and closed entries are exported"
lacks  "$ON" "$REPO" "repository path redacted"
has    "$ON" "<repo>/src/guard.mjs" "repository path becomes <repo>"
has    "$ON" "<path>/notes.txt" "a path outside the repo keeps only its file name"
lacks  "$ON" "/home/tester-kx" "no home path of the person remains"
for leak in "jane.doe@example.org" "0f1e2d3c-4b5a-4968-8777-665544332211" "tester-kx" "Jane Q Tester" "edproj" \
            "acme-internal" 'C:\Users\jdoe' "jdoe" "SECRET_CODE_MARKER" "UNCLOSED_MARKER" \
            "eyJhbGciOiJIUzI1NiJ9" "hunter2hunter2" "abcd1234efgh5678" "sk-abcdefghijklmnop1234" \
            "abcdefghijklmnop12345678" "10.20.30.40" "db.internal.acme.corp" "s3cr3tpass" "deploy:"; do
  lacks "$ON" "$leak" "redacted: $leak"
done
for kept in "<path>/x.py" "<path>/y.py" "<path>/main.py" "<path>/a.txt" "<path>/b.txt" "<path>/c.txt" \
            "[code block omitted]" "Text before the fence." "<email>" "<uuid>" "<user>" "<ip>" "<host>" \
            "<credentials>@git.example.org" "DB_PASSWORD=<secret>" "api_key: <secret>"; do
  has "$ON" "$kept" "placeholder in place: $kept"
done
for kept in 'inline `symbols`' "GET /api/v1/users" "https://github.com/org/repo" "0.15.0" "author: reviewer" \
            "~/.claude-kat/settings.json" "~/.codex/config.toml" "<path>/config" \
            "~/.claude/projects/<project>/abc.jsonl" "fix/<user>-login" \
            "plan drift in <repo>/src" "status: inbox" "kind: friction" "since: 2026-11-24"; do
  has "$ON" "$kept" "kept as written: $kept"
done

echo "== privacy off"
OFF="$TMP/off.md"
LINE="$(run off "$TMP/data.json" --out "$OFF" 2>&1)"
has    "$OFF" "- Privacy: off" "header says privacy off"
lacks  "$OFF" "- Redacted:" "no Redacted line when off"
has    "$OFF" "jane.doe@example.org" "raw e-mail kept when off"
has    "$OFF" "SECRET_CODE_MARKER" "raw code kept when off"
has    "$OFF" 'C:\Users\jdoe\proj\a.txt' "raw Windows path kept when off"
case "$LINE" in *"Read it before"*) bad "no read-through line when off";; *) ok "no read-through line when off";; esac

echo "== no marker means on; the old env var changes nothing"
run "" "$TMP/data.json" --out "$TMP/unset.md" >/dev/null 2>&1
has   "$TMP/unset.md" "- Privacy: on" "no marker file means on"
run env-off "$TMP/data.json" --out "$TMP/unknown.md" >/dev/null 2>&1
has   "$TMP/unknown.md" "- Privacy: on" "CS_PRIVACY=off in the environment no longer turns privacy off"
lacks "$TMP/unknown.md" "jane.doe@example.org" "the old env var still redacts"

echo "== output options"
run on "$TMP/data.json" >/dev/null 2>&1
DEFAULT="$HOMEDIR/codescout-feedback-$(date +%Y-%m-%d).md"
[ -f "$DEFAULT" ] && ok "default file is ~/codescout-feedback-<date>.md" || bad "default file is ~/codescout-feedback-<date>.md"
run on "$TMP/data.json" --out - 2>/dev/null | grep -qF "# Codescout feedback export" && ok "--out - prints to stdout" || bad "--out - prints to stdout"
run on "$TMP/data.json" --box frictions --out "$TMP/one.md" >/dev/null 2>&1
has   "$TMP/one.md" "## frictions (1)" "--box keeps the named box"
lacks "$TMP/one.md" "## runtime" "--box leaves the others out"

echo "== failures exit 2 and name the fix"
ERR="$(run on "$TMP/data.json" --box nope --out "$TMP/x.md" 2>&1 >/dev/null)"; RC=$?
[ "$RC" -eq 2 ] && ok "unknown box exits 2" || bad "unknown box exits 2 (rc=$RC)"
case "$ERR" in *"Boxes here: frictions, bugs, runtime, broken"*) ok "unknown box lists the keys";; *) bad "unknown box lists the keys: $ERR";; esac
ERR="$(run on "$TMP/empty.json" --out "$TMP/x.md" 2>&1 >/dev/null)"; RC=$?
[ "$RC" -eq 2 ] && ok "no box exits 2" || bad "no box exits 2 (rc=$RC)"
case "$ERR" in *"no boxes found"*) ok "no box says so";; *) bad "no box says so: $ERR";; esac
ERR="$(run on "$TMP/fresh.json" --out "$TMP/x.md" 2>&1 >/dev/null)"; RC=$?
[ "$RC" -eq 2 ] && ok "a refused box --json exits 2" || bad "a refused box --json exits 2 (rc=$RC)"
case "$ERR" in *"no boxes found"*"Run it inside a repository that has a codescout box"*) ok "a refused box --json says no boxes found, with the fix";; *) bad "a refused box --json says no boxes found, with the fix: $ERR";; esac
echo '{"refused": {"done": false, "not_done": "run the box migration first"}, "boxes": {}}' > "$TMP/other.json"
ERR="$(run on "$TMP/other.json" --out "$TMP/x.md" 2>&1 >/dev/null)"; RC=$?
[ "$RC" -eq 2 ] && ok "another refusal exits 2" || bad "another refusal exits 2 (rc=$RC)"
case "$ERR" in *"no boxes found"*) bad "another refusal is not told as no boxes: $ERR";; *"run the box migration first"*) ok "another refusal shows the reason codescout gives";; *) bad "another refusal shows the reason codescout gives: $ERR";; esac
echo '{"raw": "{broken"}' > "$TMP/broken.json"
ERR="$(run on "$TMP/broken.json" --out "$TMP/x.md" 2>&1 >/dev/null)"; RC=$?
[ "$RC" -eq 2 ] && ok "an answer that is not JSON exits 2" || bad "an answer that is not JSON exits 2 (rc=$RC)"
case "$ERR" in *"its answer is not JSON"*) ok "an answer that is not JSON is told as such";; *) bad "an answer that is not JSON is told as such: $ERR";; esac
echo '{"raw": "{}", "sleep": 5}' > "$TMP/slow.json"
ERR="$(STUB_DATA="$TMP/slow.json" PATH="$BIN:$PATH" HOME="$HOMEDIR" python3 -I -c 'import runpy, sys
g = runpy.run_path(sys.argv[1]); main = g["main"]; main.__globals__["TIMEOUT_S"] = 1; sys.exit(main(sys.argv[2:]))' "$EXPORT" --project "$REPO" --out "$TMP/x.md" 2>&1 >/dev/null)"; RC=$?
[ "$RC" -eq 2 ] && ok "a timeout exits 2" || bad "a timeout exits 2 (rc=$RC)"
case "$ERR" in *"no answer in 1 s"*) ok "a timeout is told as such";; *) bad "a timeout is told as such: $ERR";; esac
PYREAL="$(python3 -c 'import sys; print(sys.executable)')"  # python3 may be a shim that needs bash on PATH
ERR="$(env PATH="$TMP/empty" HOME="$HOMEDIR" "$PYREAL" -I "$EXPORT" --project "$REPO" --out "$TMP/x.md" 2>&1 >/dev/null)"; RC=$?
[ "$RC" -eq 2 ] && ok "missing codescout exits 2" || bad "missing codescout exits 2 (rc=$RC)"
case "$ERR" in *"codescout is not on PATH"*) ok "missing codescout names the fix";; *) bad "missing codescout names the fix: $ERR";; esac
[ ! -e "$TMP/x.md" ] && ok "a failed run writes no file" || bad "a failed run writes no file"

echo "== the first version is gone"
[ ! -e "$ROOT/scripts/export-feedback.py" ] && ok "scripts/export-feedback.py removed" || bad "scripts/export-feedback.py removed"

echo
echo "export-feedback: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
