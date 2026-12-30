#!/bin/bash
# Tests for constitution-guard.sh. Stubs the `codescout` binary via PATH so
# this test needs no real build and no real catalog — see
# hooks/il3-deny-hook.test.sh for the black-box invocation style this mirrors.
set -uo pipefail

HOOK="$(cd "$(dirname "$0")" && pwd)/constitution-guard.mjs"
PASS=0
FAIL=0

STUB_DIR=$(mktemp -d)
cat > "$STUB_DIR/codescout" <<'EOF'
#!/bin/bash
[ -n "${CS_ARGS_FILE:-}" ] && echo "$3" > "$CS_ARGS_FILE"
echo "${CS_STUB_RESPONSE:-[]}"
EOF
chmod +x "$STUB_DIR/codescout"
export PATH="$STUB_DIR:$PATH"

PROJECT=$(mktemp -d)
trap 'rm -rf "$STUB_DIR" "$PROJECT"' EXIT
mkdir -p "$PROJECT/.git"
# The guard starts the binary only when the project has a constitution (a collection folder
# docs/boxes/<box>/constitution/ with a readme.md, the rule source of `codescout constitution-check`).
mkdir -p "$PROJECT/docs/boxes/constitution/constitution"
echo x > "$PROJECT/docs/boxes/constitution/constitution/readme.md"

assert() {
  local label="$1" input="$2" expected_decision="$3"
  local got decision
  got=$(echo "$input" | node "$HOOK")
  if [ -z "$got" ]; then
    decision="allow"
  else
    decision=$(echo "$got" | jq -r '.hookSpecificOutput.permissionDecision // "allow"' 2>/dev/null)
    [ -z "$decision" ] && decision="allow"
  fi
  if [ "$decision" = "$expected_decision" ]; then
    PASS=$((PASS+1))
  else
    FAIL=$((FAIL+1))
    echo "FAIL: $label — expected $expected_decision, got $decision (raw: $got)"
  fi
}

mkinput() {
  local sid="$1" path="$2"
  jq -n --arg cwd "$PROJECT" --arg sid "$sid" --arg p "$path" \
    '{tool_name:"Edit", cwd:$cwd, session_id:$sid, tool_input:{file_path:$p}}'
}

export CS_STUB_RESPONSE='[]'
assert "no matches -> allow" "$(mkinput s1 src/x.kt)" "allow"

# The globs of a rule start at the repository root, and a native Edit sends an absolute path.
export CS_ARGS_FILE="$STUB_DIR/args"
asked() {
  echo "$2" | node "$HOOK" >/dev/null
  if [ "$(cat "$CS_ARGS_FILE")" = "$3" ]; then PASS=$((PASS+1)); else FAIL=$((FAIL+1)); echo "FAIL: $1 — asked for '$(cat "$CS_ARGS_FILE")', expected '$3'"; fi
}
asked "a file of the project is asked for from its root" "$(mkinput s1 "$PROJECT/src/x.kt")" "src/x.kt"
asked "a file outside the project keeps its path" "$(mkinput s1 "$PROJECT-other/x.kt")" "$PROJECT-other/x.kt"
asked "a relative path stays as it is" "$(mkinput s1 src/x.kt)" "src/x.kt"

export CS_STUB_RESPONSE='[{"id":"C-1","tracker_id":"t1","title":"T","rule":"R"}]'
rm -rf "$PROJECT/.codescout/constitution-seen"
assert "unseen match -> deny" "$(mkinput s2 src/solver/x.kt)" "deny"
assert "same session, same rule, second touch -> allow" "$(mkinput s2 src/solver/y.kt)" "allow"
assert "different session -> deny again (not seen in THIS session)" "$(mkinput s3 src/solver/x.kt)" "deny"

assert "missing session_id -> allow" "$(jq -n --arg cwd "$PROJECT" --arg p "src/solver/x.kt" '{tool_name:"Edit", cwd:$cwd, tool_input:{file_path:$p}}')" "allow"

seed_state() {
  local sid="$1" content="$2"
  mkdir -p "$PROJECT/.codescout/constitution-seen"
  printf '%s' "$content" > "$PROJECT/.codescout/constitution-seen/$sid.json"
}

export CS_STUB_RESPONSE='[{"id":"C-1","tracker_id":"t1","title":"T","rule":"R"}]'
rm -rf "$PROJECT/.codescout/constitution-seen"
seed_state s6 'not valid json'
assert "corrupt state file -> deny (recovers, does not crash/hang)" "$(mkinput s6 src/solver/x.kt)" "deny"
assert "corrupt state healed, second touch same session -> allow" "$(mkinput s6 src/solver/x.kt)" "allow"

rm -rf "$PROJECT/.codescout/constitution-seen"
export CS_STUB_RESPONSE='[{"id":"C-1","tracker_id":"t1","title":"T1","rule":"R1"}]'
assert "tracker t1's C-1 -> deny (first time)" "$(mkinput s7 src/solver/x.kt)" "deny"

export CS_STUB_RESPONSE='[{"id":"C-1","tracker_id":"t2","title":"T2","rule":"R2"}]'
assert "tracker t2's distinct C-1 (same session) -> deny (not deduped against t1's C-1)" "$(mkinput s7 src/solver/x.kt)" "deny"

export CS_STUB_RESPONSE='[{"id":"C-1","tracker_id":"t2","title":"T2","rule":"R2"}]'
assert "same tracker_id/id pair, new session -> deny again (session isolation preserved)" "$(mkinput s5 src/solver/x.kt)" "deny"

# --- a linked worktree of a commit from before the constitution: the rules of the main checkout apply
MAIN="$PROJECT/main"; WT="$MAIN/.worktrees/old"
wtinput() { jq -n --arg cwd "$WT" --arg p "$WT/$1" '{tool_name:"Edit", cwd:$cwd, session_id:"w1", tool_input:{file_path:$p}}'; }
git init -q "$MAIN"
git -C "$MAIN" -c user.name=t -c user.email=t@t -c commit.gpgSign=false commit -q --allow-empty -m init
git -C "$MAIN" worktree add -q "$WT" -b old
rm -f "$CS_ARGS_FILE"
assert "worktree, no constitution anywhere -> allow" "$(wtinput src/x.kt)" "allow"
if [ ! -e "$CS_ARGS_FILE" ]; then PASS=$((PASS+1)); else FAIL=$((FAIL+1)); echo "FAIL: worktree, no constitution anywhere — the binary was started"; fi
mkdir -p "$MAIN/docs/boxes/constitution/constitution"
echo x > "$MAIN/docs/boxes/constitution/constitution/readme.md"
assert "worktree, rule in the main checkout -> deny" "$(wtinput src/x.kt)" "deny"
if [ "$(cat "$CS_ARGS_FILE" 2>/dev/null)" = "src/x.kt" ]; then PASS=$((PASS+1)); else FAIL=$((FAIL+1)); echo "FAIL: worktree — asked for '$(cat "$CS_ARGS_FILE" 2>/dev/null)', expected 'src/x.kt'"; fi
assert "worktree, the same call again -> allow" "$(wtinput src/x.kt)" "allow"

# --- binary resolution off PATH (docs/boxes/quality/bugs/2026-11-24-constitution-hooks-cannot-find-the-codescout-binary-off-path.md)
# A minimal PATH that excludes the stub dir and any real codescout. Asserted
# below so these cases cannot pass vacuously.
NODE_BIN=$(command -v node)
MIN_PATH="$(dirname "$NODE_BIN"):/usr/bin:/bin"
if PATH="$MIN_PATH" command -v codescout >/dev/null 2>&1; then
  FAIL=$((FAIL+1))
  echo "FAIL: precondition — codescout is resolvable on the minimal PATH ($MIN_PATH); off-PATH cases would be vacuous"
else
  FAKE_HOME=$(mktemp -d)
  EMPTY_HOME=$(mktemp -d)
  mkdir -p "$FAKE_HOME/.cargo/bin"
  cp "$STUB_DIR/codescout" "$FAKE_HOME/.cargo/bin/codescout"
  export CS_STUB_RESPONSE='[{"id":"C-1","tracker_id":"t1","title":"T","rule":"R"}]'

  rm -rf "$PROJECT/.codescout/constitution-seen"
  got=$(mkinput s8 src/solver/x.kt | env -u CLAUDE_CONFIG_DIR HOME="$FAKE_HOME" PATH="$MIN_PATH" "$NODE_BIN" "$HOOK")
  if echo "$got" | jq -e '.hookSpecificOutput.permissionDecision == "deny" and .hookSpecificOutput.hookEventName == "PreToolUse"' >/dev/null 2>&1; then
    PASS=$((PASS+1))
  else
    FAIL=$((FAIL+1))
    echo "FAIL: binary only in ~/.cargo/bin -> deny (raw: $got)"
  fi

  rm -rf "$PROJECT/.codescout/constitution-seen"
  got=$(mkinput s9 src/solver/x.kt | env -u CLAUDE_CONFIG_DIR HOME="$EMPTY_HOME" PATH="$MIN_PATH" "$NODE_BIN" "$HOOK"; echo "rc=$?")
  if [ "$got" = "rc=0" ]; then
    PASS=$((PASS+1))
  else
    FAIL=$((FAIL+1))
    echo "FAIL: binary nowhere -> no output, exit 0 (raw: $got)"
  fi
  rm -rf "$FAKE_HOME" "$EMPTY_HOME"
fi
rm -rf "$PROJECT/.codescout/constitution-seen"

echo "== constitution-guard.sh: $PASS passed, $FAIL failed =="
[ "$FAIL" -eq 0 ]
