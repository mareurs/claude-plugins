#!/bin/bash
# tests/test-session-start-payload.sh — payload-size and pointer-content
# regression guard for the injection-budget redesign.
source "$(dirname "${BASH_SOURCE[0]}")/lib/fixtures.sh"

echo "── session-start payload ──"
HOOK="$HOOK_DIR/session-start.mjs"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT

FAKE_HOME="$T/_home"
mkdir -p "$FAKE_HOME"
make_hook_hosts "$T/bin"

make_git_repo "$T/proj"
make_codescout_dir "$T/proj"
# Place memories + system-prompt under .codescout/ (fixture's make_memories
# uses legacy .codescout/ which loses to .codescout/ in detect.py's project-dir lookup).
mkdir -p "$T/proj/.codescout/memories"
echo "# Arch" > "$T/proj/.codescout/memories/arch.md"
echo "# Patterns" > "$T/proj/.codescout/memories/patterns.md"
echo "SYSTEM PROMPT CONTENT" > "$T/proj/.codescout/system-prompt.md"
# Inline .mcp.json with codescout-matching command (fixture write_mcp_json
# uses fake-ce which doesn't match detect.py's codescout|codescout regex).
cat > "$T/proj/.mcp.json" <<'MCP'
{"mcpServers":{"codescout":{"command":"/usr/local/bin/codescout","args":["serve"]}}}
MCP

run_hook() {
  HOME="$FAKE_HOME" CLAUDE_CONFIG_DIR="" "$T/bin/claude" node "$HOOK" 2>/dev/null
}

INPUT=$(printf '{"cwd":"%s","session_id":"size-sid","source":"startup"}' "$T/proj")
OUT=$(echo "$INPUT" | run_hook)
CTX=$(echo "$OUT" | jq -r '.hookSpecificOutput.additionalContext // empty')
# The size in bytes, with the fixture path replaced by a project path of 41 B, so that the result depends on neither
# TMPDIR nor the locale.
payload_size() { local s=${1//"$T/proj"//home/user/work/some-group/a-project-name}; printf '%s' "$s" | wc -c; }
SIZE=$(payload_size "$CTX")

# Test 1: total payload size budget. 2950 B, not 2048: the start text of the scratch box alone takes up to
# 1250 B; Test 8 measures the payload that holds it with a fake binary. The 2 KB preview guard is Test 2.
if [ "$SIZE" -le 2950 ]; then
  pass "payload size $SIZE B ≤ 2950"
else
  fail "payload size $SIZE B exceeds the 2950 B budget"
fi

# Test 2: recon pointer present in first 2 KB
PREVIEW=$(printf '%s' "$CTX" | head -c 2048)
if echo "$PREVIEW" | grep -q "codescout-companion:reconnaissance"; then
  pass "recon pointer in first 2 KB"
else
  fail "recon pointer in first 2 KB"
fi

# Test 3: system-prompt pointer REMOVED (main agent gets it from codescout's
# ## Custom Instructions; subagents via subagent-guidance.sh — claude-code#29655)
if echo "$CTX" | grep -q 'memory(action="read", topic="system-prompt")'; then
  fail "system-prompt pointer should be removed"
else
  pass "system-prompt pointer removed"
fi

# Test 4: no verbatim recon SKILL.md body
if echo "$CTX" | grep -q "## When to Use"; then
  fail "verbatim recon body still present (expected pointer only)"
else
  pass "no verbatim recon body"
fi

# Test 5: no verbatim system prompt body
if echo "$CTX" | grep -q "SYSTEM PROMPT CONTENT"; then
  fail "verbatim system prompt still present"
else
  pass "no verbatim system prompt body"
fi

# Test 6: memory hint preserved
if echo "$PREVIEW" | grep -q "codescout MEMORIES"; then
  pass "memory hint preserved"
else
  fail "memory hint preserved"
fi

# Test 7: recon-loaded marker still written
if [ -f "$T/proj/.buddy/size-sid/recon-loaded" ]; then
  pass "recon-loaded marker written (statusline badge)"
else
  fail "recon-loaded marker written" "missing $T/proj/.buddy/size-sid/recon-loaded"
fi

# Test 8: the scratch start text. A fake codescout first on PATH answers the gate, so the size does not depend on
# the installed binary.
mkdir -p "$T/fakebin"
cat > "$T/fakebin/codescout" <<'FAKE'
#!/bin/bash
case "$*" in
  *"scratch list --json") echo '{"shown":true,"key":"scratch","entries":[]}' ;;
  *) exit 101 ;;
esac
FAKE
chmod +x "$T/fakebin/codescout"
run_fake_hook() {
  echo "$INPUT" | env PATH="$T/fakebin:$PATH" HOME="$FAKE_HOME" CLAUDE_CONFIG_DIR="" "$T/bin/claude" node "$HOOK" 2>/dev/null \
    | jq -r '.hookSpecificOutput.additionalContext // empty'
}
check_scratch_payload() { # <label> <text the payload must hold> <context> [<budget in bytes>]
  local size budget="${4:-2950}"; size=$(payload_size "$3")
  if [ "$size" -le "$budget" ] && printf '%s' "$3" | grep -qF "$2" \
     && printf '%s' "$3" | head -c 2048 | grep -q "codescout-companion:reconnaissance"; then
    pass "$1: payload $size B <= $budget, recon pointer in first 2 KB"
  else
    fail "$1: payload $size B (budget $budget), text and recon pointer" "holds text: $(printf '%s' "$3" | grep -cF "$2")"
  fi
}

check_scratch_payload "scratch start text" 'before your first change, file your plan with its body' "$(run_fake_hook)"

# Test 8b: 300 long topic names and 40 namespaces, no memories box: the banner is capped, counts the rest, and names
# the call that lists them. The budget is the usual one plus the cap of the list (MAX_TOPIC_CHARS, 400).
mkdir -p "$T/proj/.codescout/memories.keep"; cp -r "$T/proj/.codescout/memories/." "$T/proj/.codescout/memories.keep/"
for i in $(seq 1 300); do echo "# t" > "$T/proj/.codescout/memories/a-rather-long-topic-name-$i.md"; done
for i in $(seq 1 40); do mkdir -p "$T/proj/.codescout/memories/space-$i"; echo "# t" > "$T/proj/.codescout/memories/space-$i/x.md"; done
MANY_CTX="$(run_fake_hook)"
check_scratch_payload "342 memory topics" 'more; memory(action="list") names them)' "$MANY_CTX" 3350
MANY_LINE="$(printf '%s' "$MANY_CTX" | grep '^codescout MEMORIES:')"
MANY_SHOWN=$(printf '%s' "$MANY_LINE" | sed 's/^codescout MEMORIES: //; s/ (+.*//' | wc -w)
if [ "$MANY_SHOWN" -gt 5 ] && printf '%s' "$MANY_LINE" | grep -qF "(+ $((342 - MANY_SHOWN)) more;"; then
  pass "342 memory topics: $MANY_SHOWN shown, the rest counted"
else
  fail "342 memory topics: shown and hidden must add up" "$MANY_LINE"
fi
rm -rf "$T/proj/.codescout/memories"; mv "$T/proj/.codescout/memories.keep" "$T/proj/.codescout/memories"

# Test 9: >6 deep nested docs/boxes/memories/* collections + extra legacy topics + scratch start text
# must stay within the 2,950 B budget, keep recon in the first 2 KB, truncate with (+N more), and direct
# to `codescout box memories list`.
echo "# onboarding" > "$T/proj/.codescout/memories/onboarding.md"
for col in core context-engineering/composition context-engineering/context-map \
           architecture/module-boundaries infrastructure/release-pipeline \
           testing/isolation-and-fixtures extra-one/sub extra-two/sub; do
  mkdir -p "$T/proj/docs/boxes/memories/$col"
  printf -- '---\ntype: memory\n---\n# mem\n' > "$T/proj/docs/boxes/memories/$col/readme.md"
done
MEM_CTX="$(run_fake_hook)"
check_scratch_payload "memories box (>6 nested collections + topics + scratch)" 'codescout box memories list' "$MEM_CTX"
if printf '%s' "$MEM_CTX" | grep -qE 'codescout MEMORIES: .* \(\+[0-9]+ more\); \+ 2 topics via memory\(action="list"\)'; then
  pass "memories box truncation: caps shown collections with (+N more) and notes extra topics"
else
  fail "memories box truncation" "$MEM_CTX"
fi

print_summary "session-start payload"
