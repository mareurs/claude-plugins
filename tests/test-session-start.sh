#!/bin/bash
# tests/test-session-start.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib/fixtures.sh"

echo "── session-start ──"
HOOK="$HOOK_DIR/session-start.mjs"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
make_hook_hosts "$T/bin"
# A hook under a `codex` process reads the servers of this config.toml.
export CODEX_HOME="$T/codex-home"; mkdir -p "$CODEX_HOME"
printf '[mcp_servers.codescout]\ncommand = "/usr/local/bin/codescout"\n' > "$CODEX_HOME/config.toml"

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

# --- Test 3b: the only memory has a blank name (" .md") → no MEMORIES line with nothing after it ---
make_git_repo "$T/t3b"
write_ce_mcp_json "$T/t3b"
make_ce_dir "$T/t3b"
mkdir -p "$T/t3b/.codescout/memories"
echo "# space" > "$T/t3b/.codescout/memories/ .md"
OUT=$(printf '{"cwd":"%s"}' "$T/t3b" | node "$HOOK" 2>/dev/null)
if assert_context_contains "$OUT" "CODESCOUT RULES:" && ! assert_context_contains "$OUT" "codescout MEMORIES:"; then
  pass "blank memory name: no MEMORIES line"
else
  fail "blank memory name: no MEMORIES line" "$(echo "$OUT" | jq -r '.hookSpecificOutput.additionalContext' 2>/dev/null | grep MEMORIES)"
fi

# --- Test 4: system-prompt pointer REMOVED (main agent gets it from codescout's
# ## Custom Instructions; subagents via subagent-guidance.sh — claude-code#29655).
# See docs/superpowers/specs/2026-06-12-system-prompt-source-consolidation-design.md. ---
make_git_repo "$T/t4"
write_ce_mcp_json "$T/t4"
make_ce_dir "$T/t4"
make_system_prompt "$T/t4"
OUT=$(printf '{"cwd":"%s"}' "$T/t4" | node "$HOOK" 2>/dev/null)
if assert_context_contains "$OUT" "CODESCOUT RULES:" &&
   ! assert_context_contains "$OUT" "PROJECT BOOTSTRAP:" &&
   ! assert_context_contains "$OUT" 'memory(action="read", topic="system-prompt")'; then
  pass "Claude Code: a payload with no bootstrap and no system-prompt pointer"
else
  fail "Claude Code: expected a payload with no bootstrap and no system-prompt pointer" "$OUT"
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

if assert_context_contains "$OUT" "commit them there"; then
  pass "worktree with a linked .codescout: memory writes go to the main checkout"
else
  fail "worktree with a linked .codescout: memory writes go to the main checkout" "$OUT"
fi
rm "$T/t7wt/.codescout" && cp -r "$T/t7main/.codescout" "$T/t7wt/.codescout"
OUT=$(printf '{"cwd":"%s"}' "$T/t7wt" | node "$HOOK" 2>/dev/null)
if assert_context_contains "$OUT" "commit them on this branch"; then
  pass "worktree with its own .codescout: memory writes stay on the branch"
else
  fail "worktree with its own .codescout: memory writes stay on the branch" "$OUT"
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

# --- Test 12: the bootstrap block is specific to Codex; no host gets a pointer to a skill ---
make_git_repo "$T/t12"
write_ce_mcp_json "$T/t12"
make_ce_dir "$T/t12"
INPUT=$(printf '{"cwd":"%s"}' "$T/t12")
OUT=$(printf '%s' "$INPUT" | "$T/bin/claude" node "$HOOK" 2>/dev/null)
if assert_context_contains "$OUT" "CODESCOUT RULES:" &&
   ! assert_context_contains "$OUT" "PROJECT BOOTSTRAP:" &&
   ! assert_context_contains "$OUT" "codescout-companion:reconnaissance"; then
  pass "Claude Code: rules emitted, without a bootstrap block or a skill pointer"
else
  fail "Claude Code: expected rules without a bootstrap block or a skill pointer" "$OUT"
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

# --- Test 13: SessionStart writes no recon marker: the skill writes its own when it is used ---
make_git_repo "$T/t13"
write_ce_mcp_json "$T/t13"
make_ce_dir "$T/t13"
SID_T13="sid-recon-marker-test"
OUT=$(printf '{"session_id":"%s","cwd":"%s"}' "$SID_T13" "$T/t13" | node "$HOOK" 2>/dev/null)
RECON_T13="$(find "$T/t13" -name 'recon-*')"
if [ -n "$OUT" ] && [ -z "$RECON_T13" ]; then
  pass "reconnaissance: SessionStart writes no recon marker"
else
  fail "reconnaissance: SessionStart writes no recon marker" "markers=[$RECON_T13] out=[${OUT:0:80}]"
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
if [ "\$*" = "box --project $ROOT14 scratch list --json" ]; then
  echo "\${CLAUDE_CODE_SESSION_ID-}|\${CODEX_SESSION_ID-}" >> "$SF/env.log"
  if [ -f "$SF/exit" ]; then echo 'NOT DONE — no such verb'; exit "\$(cat "$SF/exit")"; fi
  cat "$SF/answer.json"; exit 0
fi
if [ "\$*" = "box --project $ROOT14 --json" ]; then
  [ -f "$SF/root.json" ] || exit 101
  cat "$SF/root.json"; exit 0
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
scratch_answer() { rm -f "$SF/exit" "$SF/calls.log" "$SF/env.log"; printf '%s' "$1" > "$SF/answer.json"; }
scratch_answer '{"shown":true,"key":"scratch","entries":[]}'
OUT=$(ss_run claude startup s-1)
if assert_context_contains "$OUT" 'At the start of every task, before your first change, file your plan with its body' && ! assert_context_contains "$OUT" "This session's scratch box has"; then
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
OUT=$(ss_run codex startup s-1 CLAUDE_CODE_SESSION_ID=y)
if [ "$(cat "$SF/env.log" 2>/dev/null)" = "|s-1" ]; then
  pass "scratch: under Codex the child gets only CODEX_SESSION_ID"
else fail "scratch: under Codex the child gets only CODEX_SESSION_ID" "env.log: $(cat "$SF/env.log" 2>/dev/null)"; fi
if assert_context_contains "$OUT" 'through Codescout `run_command`' \
   && assert_context_contains "$OUT" 'set `CODEX_SESSION_ID` to `s-1` for the command'; then
  pass "scratch: Codex gives both the identity-aware tool and the native shell session ID"
else fail "scratch: Codex gives the shell its session ID" "$OUT"; fi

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

# One start text whatever the source and whatever the box holds; the hook files nothing of its own.
for src in startup clear resume compact someday; do
  for held in '' '{"kind":"todo","status":"done"}' '{"kind":"plan","status":"open"}'; do
    scratch_answer "{\"shown\":true,\"key\":\"scratch\",\"entries\":[$held]}"
    OUT=$(ss_run claude $src s-1)
    if assert_context_contains "$OUT" 'before your first change, file your plan with its body' && ! assert_context_contains "$OUT" 'open entr' \
       && ! grep -q ' scratch add ' "$SF/calls.log"; then
      pass "scratch: $src with a box holding [$held] gives the start text, no count and no add call"
    else fail "scratch: $src with a box holding [$held]" "$OUT; calls: $(cat "$SF/calls.log" 2>/dev/null)"; fi
  done
done

rm -f "$SF/root.json"

# --- Test 15: docs/boxes/memories/* (codescout ADR 2026-12-21) takes precedence over .codescout/memories/ ---
make_git_repo "$T/t15"
write_ce_mcp_json "$T/t15"
make_ce_dir "$T/t15"
mkdir -p "$T/t15/.codescout/memories" "$T/t15/docs/boxes/memories/core"
echo "# onboarding marker" > "$T/t15/.codescout/memories/onboarding.md"
cat > "$T/t15/docs/boxes/memories/core/readme.md" <<'EOF'
---
type: memory
---
# Core
EOF
OUT=$(printf '{"cwd":"%s"}' "$T/t15" | node "$HOOK" 2>/dev/null)
if assert_context_contains "$OUT" "codescout MEMORIES: memories/core" \
   && assert_context_contains "$OUT" 'codescout box memories list' \
   && ! assert_context_contains "$OUT" 'codescout MEMORIES: onboarding' \
   && ! assert_context_contains "$OUT" 'memory(action="read"'; then
  pass "memories box: prefers memories/core and filters onboarding marker"
else
  fail "memories box: prefers memories/core and filters onboarding marker" "$OUT"
fi

# Partially migrated repo (memories/core + non-onboarding topic) notes remaining topic count;
# nested collection (`memories/infra/ci`) is found while ended (`ended:`) and support (`files`, `scripts`) folders are skipped.
echo "# gotchas" > "$T/t15/.codescout/memories/gotchas.md"
mkdir -p "$T/t15/docs/boxes/memories/infra/ci" "$T/t15/docs/boxes/memories/retired" "$T/t15/docs/boxes/memories/core/files/x"
printf -- '---\ntype: memory\n---\n' > "$T/t15/docs/boxes/memories/infra/ci/readme.md"
printf -- '---\ntype: memory\nended: 2026-12-20\n---\n' > "$T/t15/docs/boxes/memories/retired/readme.md"
printf -- '---\ntype: memory\n---\n' > "$T/t15/docs/boxes/memories/core/files/x/readme.md"
OUT=$(printf '{"cwd":"%s"}' "$T/t15" | node "$HOOK" 2>/dev/null)
if assert_context_contains "$OUT" 'codescout MEMORIES: memories/core memories/infra/ci; + 1 topic via memory(action="list")' \
   && ! assert_context_contains "$OUT" 'memories/retired' \
   && ! assert_context_contains "$OUT" 'files/x'; then
  pass "memories box: nested collections + extra topic count, skipping ended and support folders"
else
  fail "memories box: nested collections + extra topic count" "$OUT"
fi

print_summary "session-start"
