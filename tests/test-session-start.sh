#!/bin/bash
# tests/test-session-start.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib/fixtures.sh"

echo "── session-start ──"
HOOK="$HOOK_DIR/session-start.mjs"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
make_hook_hosts "$T/bin"

# write_mcp_json fixture uses fake-ce which doesn't match detect.mjs's
# /codescout/ regex; write directly with a matching command (a real, exec-able
# dummy binary — the auto-reindex block in session-start.mjs additionally
# requires CS_BINARY to statSync as a real file, not just resolve a path).
write_ce_mcp_json() {
  local dir="$1"
  local dummy_bin="$dir/fake-codescout"
  printf '#!/bin/bash\nexit 0\n' > "$dummy_bin"
  chmod +x "$dummy_bin"
  cat > "$dir/.mcp.json" <<EOF
{
  "mcpServers": {
    "codescout": {
      "command": "$dummy_bin",
      "args": ["serve"]
    }
  }
}
EOF
}

# --- Test 1: no CE → silent exit ---
make_git_repo "$T/t1"
OUT=$(printf '{"cwd":"%s"}' "$T/t1" | CLAUDE_CONFIG_DIR="$T/empty" node "$HOOK" 2>/dev/null)
if assert_no_output "$OUT"; then pass "no CE: silent exit"; else fail "no CE: silent exit" "$OUT"; fi

# --- Test 2: CE configured, not onboarded (no project.toml) ---
make_git_repo "$T/t2"
write_ce_mcp_json "$T/t2"
OUT=$(printf '{"cwd":"%s"}' "$T/t2" | node "$HOOK" 2>/dev/null)
if assert_context_contains "$OUT" "not yet onboarded"; then
  pass "not onboarded: hint shown"
else
  fail "not onboarded: hint shown" "$(echo "$OUT" | jq -r '.hookSpecificOutput.additionalContext' 2>/dev/null | head -3)"
fi

# --- Test 3: has memories → CE MEMORIES: shown ---
make_git_repo "$T/t3"
write_ce_mcp_json "$T/t3"
make_ce_dir "$T/t3"
make_memories "$T/t3"
OUT=$(printf '{"cwd":"%s"}' "$T/t3" | node "$HOOK" 2>/dev/null)
if assert_context_contains "$OUT" "codescout MEMORIES:"; then
  pass "memories: hint shown"
else
  fail "memories: hint shown" "$(echo "$OUT" | jq -r '.hookSpecificOutput.additionalContext' 2>/dev/null | head -3)"
fi

# --- Test 4: system-prompt pointer REMOVED (main agent gets it from codescout's
# ## Custom Instructions; subagents via subagent-guidance.sh — claude-code#29655).
# See docs/superpowers/specs/2026-06-12-system-prompt-source-consolidation-design.md. ---
make_git_repo "$T/t4"
write_ce_mcp_json "$T/t4"
make_ce_dir "$T/t4"
make_system_prompt "$T/t4"
OUT=$(printf '{"cwd":"%s"}' "$T/t4" | node "$HOOK" 2>/dev/null)
if assert_context_contains "$OUT" "PROJECT BOOTSTRAP:" &&
   ! assert_context_contains "$OUT" 'memory(action="read", topic="system-prompt")'; then
  pass "bootstrap emitted without the system-prompt pointer"
else
  fail "expected bootstrap without the system-prompt pointer" "$OUT"
fi

# --- Test 5: index stale → INDEX: Refreshing message ---
make_git_repo "$T/t5"
write_ce_mcp_json "$T/t5"
make_ce_dir "$T/t5"
seed_index_state "$T/t5" "deadbeef0000000000000000000000000000000000"
OUT=$(printf '{"cwd":"%s"}' "$T/t5" | node "$HOOK" 2>/dev/null)
if assert_context_contains "$OUT" "INDEX: Refreshing"; then
  pass "stale index: refresh triggered"
else
  fail "stale index: refresh triggered" "$(echo "$OUT" | jq -r '.hookSpecificOutput.additionalContext' 2>/dev/null | head -5)"
fi

# --- Test 6: index current → no INDEX message ---
make_git_repo "$T/t6"
write_ce_mcp_json "$T/t6"
make_ce_dir "$T/t6"
HEAD=$(git -C "$T/t6" rev-parse HEAD)
seed_index_state "$T/t6" "$HEAD"
OUT=$(printf '{"cwd":"%s"}' "$T/t6" | node "$HOOK" 2>/dev/null)
if ! assert_context_contains "$OUT" "INDEX:"; then
  pass "current index: no refresh"
else
  fail "current index: no refresh" "index message appeared unexpectedly"
fi

# --- Test 7: inside worktree → WORKTREE SESSION, no INDEX ---
make_git_repo "$T/t7main"
write_ce_mcp_json "$T/t7main"
make_ce_dir "$T/t7main"
seed_index_state "$T/t7main" "deadbeef0000000000000000000000000000000000"
make_worktree "$T/t7main" "$T/t7wt"
cp "$T/t7main/.mcp.json" "$T/t7wt/.mcp.json"
cp "$T/t7main/fake-codescout" "$T/t7wt/fake-codescout" 2>/dev/null || true
ln -s "$T/t7main/.codescout" "$T/t7wt/.codescout"
OUT=$(printf '{"cwd":"%s"}' "$T/t7wt" | node "$HOOK" 2>/dev/null)
if assert_context_contains "$OUT" "WORKTREE SESSION" && ! assert_context_contains "$OUT" "INDEX:"; then
  pass "worktree: WORKTREE SESSION shown, no INDEX"
else
  fail "worktree: WORKTREE SESSION shown, no INDEX" "$(echo "$OUT" | jq -r '.hookSpecificOutput.additionalContext' 2>/dev/null | head -5)"
fi

# --- Test 8: drift warnings ---
make_git_repo "$T/t8"
write_ce_mcp_json "$T/t8"
make_ce_dir "$T/t8" "true"
HEAD=$(git -C "$T/t8" rev-parse HEAD)
seed_drift_db "$T/t8" "$HEAD"
OUT=$(printf '{"cwd":"%s"}' "$T/t8" | node "$HOOK" 2>/dev/null)
if assert_context_contains "$OUT" "DRIFT WARNING"; then
  pass "drift: warning shown"
else
  fail "drift: warning shown" "$(echo "$OUT" | jq -r '.hookSpecificOutput.additionalContext' 2>/dev/null | head -5)"
fi

# --- Test 9: worktree resumed with real .codescout/ dir, main HAS embeddings → NO symlink ---
# (see docs/issues/archive/2026-11-12-worktree-hooks-link-the-legacy-embeddings-store-into-every-worktree.md)
make_git_repo "$T/t9main"
make_codescout_dir "$T/t9main"
make_embeddings_dir "$T/t9main"
write_ce_mcp_json "$T/t9main"
make_worktree "$T/t9main" "$T/t9wt"
write_ce_mcp_json "$T/t9wt"
mkdir -p "$T/t9wt/.codescout"
echo '[project]' > "$T/t9wt/.codescout/project.toml"
OUT=$(printf '{"cwd":"%s"}' "$T/t9wt" | node "$HOOK" 2>/dev/null)
if [ ! -e "$T/t9wt/.codescout/embeddings" ] && [ ! -L "$T/t9wt/.codescout/embeddings" ]; then
  pass "worktree real .codescout/, main has embeddings: no symlink created"
else
  fail "worktree real .codescout/, main has embeddings: no symlink created" \
    "$(ls -la "$T/t9wt/.codescout/" 2>/dev/null)"
fi

# --- Test 10: worktree real .codescout/, embeddings missing from main → no symlink ---
make_git_repo "$T/t10main"
make_codescout_dir "$T/t10main"
# intentionally no make_embeddings_dir
write_ce_mcp_json "$T/t10main"
make_worktree "$T/t10main" "$T/t10wt"
write_ce_mcp_json "$T/t10wt"
mkdir -p "$T/t10wt/.codescout"
echo '[project]' > "$T/t10wt/.codescout/project.toml"
OUT=$(printf '{"cwd":"%s"}' "$T/t10wt" | node "$HOOK" 2>/dev/null)
if [ ! -e "$T/t10wt/.codescout/embeddings" ]; then
  pass "worktree real .codescout/, no embeddings in main: no symlink"
else
  fail "worktree real .codescout/, no embeddings in main: no symlink" \
    "unexpected: $(ls -la "$T/t10wt/.codescout/embeddings" 2>/dev/null)"
fi

# --- Test 11: worktree real .codescout/, embeddings already present → not overwritten ---
make_git_repo "$T/t11main"
make_codescout_dir "$T/t11main"
make_embeddings_dir "$T/t11main"
write_ce_mcp_json "$T/t11main"
make_worktree "$T/t11main" "$T/t11wt"
write_ce_mcp_json "$T/t11wt"
mkdir -p "$T/t11wt/.codescout/embeddings"
echo "local" > "$T/t11wt/.codescout/embeddings/local.db"
OUT=$(printf '{"cwd":"%s"}' "$T/t11wt" | node "$HOOK" 2>/dev/null)
if [ -d "$T/t11wt/.codescout/embeddings" ] && [ ! -L "$T/t11wt/.codescout/embeddings" ]; then
  pass "worktree real .codescout/, embeddings already present: not overwritten"
else
  fail "worktree real .codescout/, embeddings already present: not overwritten" \
    "$(ls -la "$T/t11wt/.codescout/embeddings" 2>/dev/null)"
fi

# --- Test 12: the reconnaissance Skill pointer is specific to Claude Code ---
make_git_repo "$T/t12"
write_ce_mcp_json "$T/t12"
make_ce_dir "$T/t12"
INPUT=$(printf '{"cwd":"%s"}' "$T/t12")
OUT=$(printf '%s' "$INPUT" | "$T/bin/claude" node "$HOOK" 2>/dev/null)
if assert_context_contains "$OUT" "codescout-companion:reconnaissance"; then
  pass "Claude Code: reconnaissance pointer emitted"
else
  fail "Claude Code: reconnaissance pointer missing" "$OUT"
fi

# Codex host detection reads /proc on Linux.
if [ "$(uname -s)" = Linux ]; then
  OUT=$(printf '%s' "$INPUT" | "$T/bin/codex" node "$HOOK" 2>/dev/null)
  if assert_context_contains "$OUT" "PROJECT BOOTSTRAP:" &&
     ! assert_context_contains "$OUT" "codescout-companion:reconnaissance"; then
    pass "Codex: bootstrap emitted without the reconnaissance Skill pointer"
  else
    fail "Codex: expected bootstrap without the reconnaissance Skill pointer" "$OUT"
  fi
fi

# --- Test 13: reconnaissance recon-loaded marker is dropped at SessionStart ---
make_git_repo "$T/t13"
write_ce_mcp_json "$T/t13"
make_ce_dir "$T/t13"
SID_T13="sid-recon-marker-test"
OUT=$(printf '{"session_id":"%s","cwd":"%s"}' "$SID_T13" "$T/t13" | node "$HOOK" 2>/dev/null)
if [ -f "$T/t13/.buddy/$SID_T13/recon-loaded" ]; then
  pass "reconnaissance: recon-loaded marker dropped under .buddy/<sid>/"
else
  fail "reconnaissance: recon-loaded marker dropped" "marker absent at $T/t13/.buddy/$SID_T13/recon-loaded; .buddy contents: $(ls -la "$T/t13/.buddy" 2>/dev/null)"
fi

# --- Test 14: the scratch box pointer (docs/superpowers/specs/2026-11-29-scratch-box-pointer-design.md).
# A fake codescout first on PATH answers the one scratch call; any other call exits 101 (the hot view
# and the reindex fail open on it). It logs the two session variables the child received.
make_git_repo "$T/t14"
write_ce_mcp_json "$T/t14"
make_ce_dir "$T/t14"
ROOT14=$(cd "$T/t14" && git rev-parse --show-toplevel)
SF="$T/scratchfake"; mkdir -p "$SF" "$T/sbin"
cat > "$T/sbin/codescout" <<EOF
#!/bin/bash
echo "\$*" >> "$SF/calls.log"
if [ "\$*" = "box --project $ROOT14 scratch list --all --json" ]; then
  echo "\${CLAUDE_CODE_SESSION_ID-}|\${CODEX_SESSION_ID-}" >> "$SF/env.log"
  if [ -f "$SF/exit" ]; then echo 'NOT DONE — no such verb'; exit "\$(cat "$SF/exit")"; fi
  cat "$SF/answer.json"; exit 0
fi
if [ "\$*" = "box --project $ROOT14 --json" ]; then
  [ -f "$SF/root.json" ] || exit 101
  cat "$SF/root.json"; exit 0
fi
# The seed: scratch add --kind plan, then scratch list (the short key line and the first row are kept by the hook).
if [ "\$*" = "box --project $ROOT14 scratch add --kind plan --title Plan of this session" ]; then
  echo "\${CLAUDE_CODE_SESSION_ID-}|\${CODEX_SESSION_ID-}" >> "$SF/seedenv.log"
  if [ -f "$SF/add-exit" ]; then echo 'NOT DONE — unknown kind plan'; exit "\$(cat "$SF/add-exit")"; fi
  [ -f "$SF/add.out" ] || exit 101
  cat "$SF/add.out"; exit 0
fi
if [ "\$*" = "box --project $ROOT14 scratch list" ]; then
  echo "\${CLAUDE_CODE_SESSION_ID-}|\${CODEX_SESSION_ID-}" >> "$SF/seedenv.log"
  if [ -f "$SF/list-exit" ]; then echo 'NOT DONE'; exit "\$(cat "$SF/list-exit")"; fi
  [ -f "$SF/list.out" ] || exit 101
  cat "$SF/list.out"; exit 0
fi
exit 101
EOF
chmod +x "$T/sbin/codescout"
# ss_run <host> <source> <session id or empty> [VAR=value ...]
ss_run() {
  local host="$1" src="$2" sid="$3" input; shift 3
  if [ -n "$sid" ]; then input=$(printf '{"cwd":"%s","session_id":"%s","source":"%s"}' "$T/t14" "$sid" "$src")
  else input=$(printf '{"cwd":"%s","source":"%s"}' "$T/t14" "$src"); fi
  printf '%s' "$input" | env PATH="$T/sbin:$PATH" "$@" "$T/bin/$host" node "$HOOK" 2>/dev/null
}
scratch_answer() { rm -f "$SF/exit" "$SF/calls.log" "$SF/env.log" "$SF/seedenv.log" "$SF/add-exit" "$SF/list-exit" "$SF/add.out" "$SF/list.out"; printf '%s' "$1" > "$SF/answer.json"; }
# scratch_seed_answer: what the fake prints for the seed (the key line then the note, the row then the footer).
SEED_KEY="2026-12-15-plan-of-this-session"
scratch_seed_answer() {
  printf '%s\nnote: made the scratch box of session s-1 in /x/y/boxes/s-1\n' "$SEED_KEY" > "$SF/add.out"
  printf '%s  open  Plan of this session\n1 live of 1 entries; 0 terminal and 0 archived are not shown (--all)\n' "$SEED_KEY" > "$SF/list.out"
}

scratch_answer '{"shown":true,"key":"scratch","entries":[]}'
OUT=$(ss_run claude startup s-1)
if assert_context_contains "$OUT" 'codescout box scratch add --kind note|todo|question|ruling|plan|friction|residual' && ! assert_context_contains "$OUT" "This session's scratch box has"; then
  pass "scratch: an empty own box at startup gives the teaching text and no count"
else fail "scratch: an empty own box at startup gives the teaching text" "$OUT"; fi

scratch_answer '{"shown":true,"key":"scratch","entries":[{"status":"open"},{"status":"open"}]}'
OUT=$(ss_run claude compact s-1)
if assert_context_contains "$OUT" "This session's scratch box has 2 open entries"; then
  pass "scratch: a compaction with 2 open entries names the count"
else fail "scratch: a compaction with 2 open entries names the count" "$OUT"; fi

OUT=$(ss_run claude startup s-1)
if assert_context_contains "$OUT" 'Scratch box:' && ! assert_context_contains "$OUT" 'open entries'; then
  pass "scratch: a startup with open entries gives no count line"
else fail "scratch: a startup with open entries gives no count line" "$OUT"; fi

scratch_answer '{"shown":true,"key":"scratch","entries":[]}'; printf '2' > "$SF/exit"
OUT=$(ss_run claude startup s-1)
if ! assert_context_contains "$OUT" 'Scratch box:' && assert_context_contains "$OUT" 'CODESCOUT RULES'; then
  pass "scratch: a refusal (no verb) gives no scratch text; the rules block is still there"
else fail "scratch: a refusal gives no scratch text" "$OUT"; fi

scratch_answer '{"shown":true,"key":"scratch","entries":[]}'
OUT=$(ss_run claude startup '')
if ! assert_context_contains "$OUT" 'Scratch box:' && ! grep -q ' scratch ' "$SF/calls.log" 2>/dev/null; then
  pass "scratch: no session id gives no call and no text"
else fail "scratch: no session id gives no call and no text" "calls: $(cat "$SF/calls.log" 2>/dev/null)"; fi

scratch_answer '{"shown":true,"key":"scratch","entries":[]}'
ss_run claude startup s-1 CODEX_SESSION_ID=x >/dev/null
if [ "$(cat "$SF/env.log" 2>/dev/null)" = "s-1|" ]; then
  pass "scratch: under Claude Code the child gets only CLAUDE_CODE_SESSION_ID"
else fail "scratch: under Claude Code the child gets only CLAUDE_CODE_SESSION_ID" "env.log: $(cat "$SF/env.log" 2>/dev/null)"; fi

scratch_answer '{"shown":true,"key":"scratch","entries":[]}'
ss_run codex startup s-1 CLAUDE_CODE_SESSION_ID=y >/dev/null
if [ "$(cat "$SF/env.log" 2>/dev/null)" = "|s-1" ]; then
  pass "scratch: under Codex the child gets only CODEX_SESSION_ID"
else fail "scratch: under Codex the child gets only CODEX_SESSION_ID" "env.log: $(cat "$SF/env.log" 2>/dev/null)"; fi

# Earlier sessions' open entries (Result R): the instruction line, before the teaching text, from the root view.
rm -f "$SF/root.json"
scratch_answer '{"shown":true,"key":"scratch","entries":[{},{}]}'
printf '%s' '{"shown":true,"scratch":[{"session":"s-1","open":2,"action":"listed","expires":"2026-12-13"},{"session":"other-a","open":3,"action":"listed","expires":"2026-12-13"}]}' > "$SF/root.json"
OUT=$(ss_run claude startup s-1)
PRE="${OUT%%Scratch box:*}"
if assert_context_contains "$OUT" 'Earlier sessions left 3 open scratch entries in this repository' \
   && assert_context_contains "$OUT" 'run `codescout box`' && [[ "$PRE" == *"Earlier sessions left 3"* ]] \
   && grep -qx "box --project $ROOT14 --json" "$SF/calls.log"; then
  pass "scratch: other sessions' open entries give the instruction line first, from the root view (own row left out)"
else fail "scratch: other sessions' open entries give the instruction line" "calls: $(cat "$SF/calls.log" 2>/dev/null)"; fi

# One root view per SessionStart: the hot view and the scratch pointer share the answer.
if [ "$(grep -c -x "box --project $ROOT14 --json" "$SF/calls.log")" -eq 1 ]; then
  pass "scratch: the hot view and the earlier-sessions count share one root view call"
else fail "scratch: one root view call per SessionStart" "calls: $(cat "$SF/calls.log" 2>/dev/null)"; fi

printf '%s' '{"shown":true,"scratch":[{"session":"s-1","open":2}]}' > "$SF/root.json"
OUT=$(ss_run claude startup s-1)
if ! assert_context_contains "$OUT" 'Earlier sessions left' && assert_context_contains "$OUT" 'Scratch box:'; then
  pass "scratch: only this session's own entries give no earlier-sessions line"
else fail "scratch: only own entries give no earlier-sessions line" "$OUT"; fi

rm -f "$SF/root.json"
OUT=$(ss_run claude startup s-1)
if ! assert_context_contains "$OUT" 'Earlier sessions left' && assert_context_contains "$OUT" 'Scratch box:'; then
  pass "scratch: a failing root view gives no earlier-sessions line; the teaching text stays"
else fail "scratch: a failing root view gives no earlier-sessions line" "$OUT"; fi

# The seed: a session with no box of its own gets the plan and the commands with their output.
scratch_answer '{"shown":true,"key":"scratch","entries":[]}'; scratch_seed_answer
OUT=$(ss_run claude startup s-1)
if assert_context_contains "$OUT" 'Scratch box of this session, made by the start hook:' \
   && assert_context_contains "$OUT" '$ codescout box scratch add --kind plan --title "Plan of this session"' \
   && assert_context_contains "$OUT" "$SEED_KEY  open  Plan of this session" \
   && ! assert_context_contains "$OUT" 'Scratch box:' && ! assert_context_contains "$OUT" 'made the scratch box of session' \
   && ! assert_context_contains "$OUT" 'live of 1 entries' \
   && [ "$(grep -c ' scratch add ' "$SF/calls.log")" -eq 1 ] && [ "$(grep -c 'scratch list$' "$SF/calls.log")" -eq 1 ]; then
  pass "scratch: startup with an empty own box shows the demo with the real key and row, without the note and the footer"
else fail "scratch: startup with an empty own box shows the demo" "$OUT; calls: $(cat "$SF/calls.log" 2>/dev/null)"; fi

OUT=$(ss_run claude clear s-1)
if assert_context_contains "$OUT" 'Scratch box of this session, made by the start hook:'; then
  pass "scratch: clear seeds the plan too"
else fail "scratch: clear seeds the plan too" "$OUT"; fi

scratch_answer '{"shown":true,"key":"scratch","entries":[]}'; scratch_seed_answer; printf '2' > "$SF/add-exit"
OUT=$(ss_run claude startup s-1)
if assert_context_contains "$OUT" 'Scratch box: a note this session needs later' && ! assert_context_contains "$OUT" 'NOT DONE' \
   && ! assert_context_contains "$OUT" 'unknown kind' && ! assert_context_contains "$OUT" 'made by the start hook' \
   && [ "$(grep -c ' scratch add ' "$SF/calls.log")" -eq 1 ] && ! grep -q 'scratch list$' "$SF/calls.log"; then
  pass "scratch: add refused (an old binary) gives the prose text, no error text and no second attempt"
else fail "scratch: add refused gives the prose text" "$OUT; calls: $(cat "$SF/calls.log" 2>/dev/null)"; fi

scratch_answer '{"shown":true,"key":"scratch","entries":[]}'; scratch_seed_answer; printf '2' > "$SF/list-exit"
OUT=$(ss_run claude startup s-1)
if assert_context_contains "$OUT" 'Scratch box: a note this session needs later' && ! assert_context_contains "$OUT" 'made by the start hook' \
   && ! assert_context_contains "$OUT" "$SEED_KEY"; then
  pass "scratch: add works and list fails gives the prose text, with no claim of a plan"
else fail "scratch: list failing gives the prose text" "$OUT"; fi

# A missing box is made whatever the source of the session; a source the hook does not know counts too.
for src in resume compact someday; do
  scratch_answer '{"shown":true,"key":"scratch","entries":[]}'; scratch_seed_answer
  OUT=$(ss_run claude $src s-1)
  if assert_context_contains "$OUT" 'Scratch box of this session, made by the start hook:' \
     && assert_context_contains "$OUT" "$SEED_KEY  open  Plan of this session" \
     && [ "$(grep -c ' scratch add ' "$SF/calls.log")" -eq 1 ]; then
    pass "scratch: $src with no box files the plan and shows the demo"
  else fail "scratch: $src with no box makes it" "$OUT; calls: $(cat "$SF/calls.log" 2>/dev/null)"; fi
done

for src in startup resume compact; do
  scratch_answer '{"shown":true,"key":"scratch","entries":[{"kind":"todo","status":"done"}]}'; scratch_seed_answer
  OUT=$(ss_run claude $src s-1)
  if assert_context_contains "$OUT" 'Scratch box: a note this session needs later' && ! assert_context_contains "$OUT" 'open entr' \
     && ! grep -q ' scratch add ' "$SF/calls.log"; then
    pass "scratch: $src with a box whose entries are all closed makes no add call"
  else fail "scratch: $src with a closed-only box makes no add call" "$OUT; calls: $(cat "$SF/calls.log" 2>/dev/null)"; fi
done

scratch_answer '{"shown":true,"key":"scratch","entries":[{"kind":"todo","status":"open"}]}'; scratch_seed_answer
OUT=$(ss_run claude startup s-1)
if assert_context_contains "$OUT" 'Scratch box: a note this session needs later' && ! grep -q ' scratch add ' "$SF/calls.log"; then
  pass "scratch: a startup with an open entry makes no add call"
else fail "scratch: a startup with an open entry makes no add call" "$OUT; calls: $(cat "$SF/calls.log" 2>/dev/null)"; fi

# A box holding only the seeded plan counts 0: a compaction names no count and files no second plan.
scratch_answer '{"shown":true,"key":"scratch","entries":[{"kind":"plan","status":"open"}]}'; scratch_seed_answer
OUT=$(ss_run claude compact s-1)
if assert_context_contains "$OUT" 'Scratch box: a note this session needs later' && ! assert_context_contains "$OUT" 'open entr' \
   && ! grep -q ' scratch add ' "$SF/calls.log"; then
  pass "scratch: a plan-only box after a compaction gives no count line and no add call"
else fail "scratch: a plan-only box after a compaction" "$OUT; calls: $(cat "$SF/calls.log" 2>/dev/null)"; fi

scratch_answer '{"shown":true,"key":"scratch","entries":[]}'; scratch_seed_answer
ss_run claude startup s-1 CODEX_SESSION_ID=x >/dev/null
if [ "$(sort -u "$SF/seedenv.log" 2>/dev/null)" = "s-1|" ] && [ "$(wc -l < "$SF/seedenv.log")" -eq 2 ]; then
  pass "scratch: under Claude Code the seed calls get only CLAUDE_CODE_SESSION_ID"
else fail "scratch: seed env under Claude Code" "seedenv.log: $(cat "$SF/seedenv.log" 2>/dev/null)"; fi

scratch_answer '{"shown":true,"key":"scratch","entries":[]}'; scratch_seed_answer
ss_run codex startup s-1 CLAUDE_CODE_SESSION_ID=y >/dev/null
if [ "$(sort -u "$SF/seedenv.log" 2>/dev/null)" = "|s-1" ] && [ "$(wc -l < "$SF/seedenv.log")" -eq 2 ]; then
  pass "scratch: under Codex the seed calls get only CODEX_SESSION_ID"
else fail "scratch: seed env under Codex" "seedenv.log: $(cat "$SF/seedenv.log" 2>/dev/null)"; fi

rm -f "$SF/root.json"

print_summary "session-start"
