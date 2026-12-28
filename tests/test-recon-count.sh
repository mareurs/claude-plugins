#!/usr/bin/env bash
# tests/test-recon-count.sh — recon_count.py CLI behavior
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCRIPT="$ROOT/codescout-companion/skills/reconnaissance/recon_count.py"
PASS=0; FAIL=0
ok()   { echo "  PASS: $1"; PASS=$((PASS+1)); }
bad()  { echo "  FAIL: $1 — $2"; FAIL=$((FAIL+1)); }

echo "── recon-count ──"

# The fallback and missing-SID cases start without an ambient harness identity.
# The Claude Code precedence case and each Codex case supply their own identity.
unset CLAUDE_CODE_SESSION_ID CODEX_SESSION_ID CODEX_THREAD_ID

# 1. bump F creates file with F=1 W=0
T="$(mktemp -d)"; mkdir -p "$T/.buddy"; echo "sid1" > "$T/.buddy/.current_session_id"
python3 "$SCRIPT" bump F --root "$T" 2>/dev/null
CF="$T/.buddy/sid1/recon-counts.json"
if [ -f "$CF" ] && [ "$(python3 -c "import json;d=json.load(open('$CF'));print(d['F'],d['W'])")" = "1 0" ]; then
  ok "bump F → F=1 W=0"; else bad "bump F" "got $(cat "$CF" 2>/dev/null)"; fi

# 2. second bump F → F=2
python3 "$SCRIPT" bump F --root "$T" 2>/dev/null
if [ "$(python3 -c "import json;print(json.load(open('$CF'))['F'])")" = "2" ]; then
  ok "bump F twice → F=2"; else bad "bump F twice" "got $(cat "$CF")"; fi

# 3. bump W → W=1, F preserved
python3 "$SCRIPT" bump W --root "$T" 2>/dev/null
if [ "$(python3 -c "import json;d=json.load(open('$CF'));print(d['F'],d['W'])")" = "2 1" ]; then
  ok "bump W → F=2 W=1"; else bad "bump W" "got $(cat "$CF")"; fi

# 4. read prints current counts as JSON
OUT="$(python3 "$SCRIPT" read --root "$T" 2>/dev/null)"
if [ "$(echo "$OUT" | python3 -c "import json,sys;d=json.load(sys.stdin);print(d['F'],d['W'])")" = "2 1" ]; then
  ok "read → {F:2,W:1}"; else bad "read" "got $OUT"; fi

# 5. missing .current_session_id → no-op, exit 0, no file written
T2="$(mktemp -d)"; mkdir -p "$T2/.buddy"
python3 "$SCRIPT" bump F --root "$T2" 2>/dev/null; RC=$?
if [ "$RC" = "0" ] && [ -z "$(find "$T2/.buddy" -name recon-counts.json)" ]; then
  ok "missing SID → exit 0, no file"; else bad "missing SID" "rc=$RC files=$(find "$T2/.buddy")"; fi

# 6. corrupt counts JSON → treated as zero, bump still succeeds → F=1
T3="$(mktemp -d)"; mkdir -p "$T3/.buddy/sid3"; echo "sid3" > "$T3/.buddy/.current_session_id"
echo "{ not json" > "$T3/.buddy/sid3/recon-counts.json"
python3 "$SCRIPT" bump F --root "$T3" 2>/dev/null
if [ "$(python3 -c "import json;print(json.load(open('$T3/.buddy/sid3/recon-counts.json'))['F'])")" = "1" ]; then
  ok "corrupt JSON → reset, bump F=1"; else bad "corrupt JSON" "got $(cat "$T3/.buddy/sid3/recon-counts.json")"; fi

# 7. $CLAUDE_CODE_SESSION_ID WINS over a conflicting .current_session_id pointer.
# The pointer is a documented last-writer file; on a shared checkout it can name a
# peer. buddy/scripts/statusline.py resolves the sid from the harness's own session
# id (stdin JSON), so this writer must too — otherwise the marker and counts land
# under a sid nothing reads and the badge silently never appears. Regression guard
# for the 2026-09-02 measurement, where the pointer named a peer mid-recon.
# Both directions are asserted: the env sid must be used AND the pointer sid must
# not also be written, so a "write both" mutation fails too.
T4="$(mktemp -d)"; mkdir -p "$T4/.buddy"; echo "peer-sid" > "$T4/.buddy/.current_session_id"
CLAUDE_CODE_SESSION_ID="my-sid" python3 "$SCRIPT" bump F --root "$T4" 2>/dev/null
if [ -f "$T4/.buddy/my-sid/recon-counts.json" ] && [ ! -e "$T4/.buddy/peer-sid" ]; then
  ok "env sid wins over last-writer pointer"; else bad "env sid precedence" "files=$(find "$T4/.buddy" -mindepth 1)"; fi

# 8. Codex: nothing reads .buddy/<sid>/ there, and the last-writer pointer names a Claude Code
# session. The counter and the SKILL.md marker snippet must write nothing under a CODEX_* env,
# and must still write under Claude Code (the controls). Case: bug 2026-11-26 "Reconnaissance
# statusline guidance selects a different session in Codex".
SKILL_MD="$(dirname "$SCRIPT")/SKILL.md"
T5="$(mktemp -d)"; mkdir -p "$T5/.buddy"; echo "peer-sid" > "$T5/.buddy/.current_session_id"
CODEX_THREAD_ID=thread-1 python3 "$SCRIPT" bump F --root "$T5" 2>/dev/null
if [ -z "$(find "$T5/.buddy" -mindepth 1 -type d)" ]; then ok "counter writes nothing under CODEX_THREAD_ID"; else bad "counter under Codex" "$(find "$T5/.buddy" -mindepth 1)"; fi
CODEX_SESSION_ID=s-1 python3 "$SCRIPT" bump W --root "$T5" 2>/dev/null
if [ -z "$(find "$T5/.buddy" -mindepth 1 -type d)" ]; then ok "counter writes nothing under CODEX_SESSION_ID"; else bad "counter under Codex" "$(find "$T5/.buddy" -mindepth 1)"; fi
python3 "$SCRIPT" bump F --root "$T5" 2>/dev/null
if [ -f "$T5/.buddy/peer-sid/recon-counts.json" ]; then ok "control: without a Codex env the pointer fallback still works"; else bad "pointer fallback" "$(find "$T5/.buddy" -mindepth 1)"; fi
rm -rf "$T5/.buddy/peer-sid"
SNIPPET="$(sed -n '/[Ss]tatusline marker/,/^```$/p' "$SKILL_MD" | sed -n '/^```bash/,/^```$/p' | sed '1d;$d')"
( cd "$T5" && env -u CLAUDE_CODE_SESSION_ID CODEX_THREAD_ID=thread-1 bash -c "$SNIPPET" >/dev/null 2>&1 )
if [ ! -e "$T5/.buddy/peer-sid/recon-active" ]; then ok "SKILL snippet writes no marker under a Codex env"; else bad "SKILL snippet under Codex" "$(find "$T5/.buddy" -mindepth 1)"; fi
( cd "$T5" && env -u CLAUDE_CODE_SESSION_ID -u CODEX_THREAD_ID -u CODEX_SESSION_ID bash -c "$SNIPPET" >/dev/null 2>&1 )
if [ -e "$T5/.buddy/peer-sid/recon-active" ]; then ok "control: the SKILL snippet writes the marker under Claude Code"; else bad "SKILL snippet under Claude Code" "snippet=[$SNIPPET] $(find "$T5/.buddy" -mindepth 1)"; fi

# 9. agy exports its conversation id to the shell of its agent, and its status line reads that folder.
T6="$(mktemp -d)"; mkdir -p "$T6/.buddy"; echo "peer-sid" > "$T6/.buddy/.current_session_id"
AGY_ENV=(env -u CLAUDE_CODE_SESSION_ID -u CODEX_THREAD_ID -u CODEX_SESSION_ID ANTIGRAVITY_CONVERSATION_ID=agy-1)
"${AGY_ENV[@]}" python3 "$SCRIPT" bump F --root "$T6" 2>/dev/null
( cd "$T6" && "${AGY_ENV[@]}" bash -c "$SNIPPET" >/dev/null 2>&1 )
if [ -f "$T6/.buddy/agy-1/recon-counts.json" ] && [ -e "$T6/.buddy/agy-1/recon-active" ] && [ ! -e "$T6/.buddy/peer-sid" ]; then
  ok "agy: marker and counts land under its conversation id"; else bad "agy conversation id" "$(find "$T6/.buddy" -mindepth 1)"; fi

rm -rf "$T" "$T2" "$T3" "$T4" "$T5" "$T6"
echo "── recon-count: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
