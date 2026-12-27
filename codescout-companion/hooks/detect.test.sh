#!/usr/bin/env bash
# codescout-companion/hooks/detect.test.sh
# Parity: detect.mjs (JS port) must match detect.py (Python) byte-for-byte on --json.
# Ensures the Node hook foundation resolves codescout config identically to the
# existing Python detector before any hook is ported onto it.
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PY="$HERE/../scripts/detect.py"
JS="$HERE/detect.mjs"
PASS=0
FAIL=0

echo "── detect.mjs ↔ detect.py parity ──"

cmp_case() { # desc cwd home ccd
  local desc="$1" cwd="$2" home="$3" ccd="${4:-}"
  local py js
  py="$(CWD="$cwd" HOME="$home" CLAUDE_CONFIG_DIR="$ccd" python3 "$PY" --json)"
  js="$(CWD="$cwd" HOME="$home" CLAUDE_CONFIG_DIR="$ccd" node "$JS" --json)"
  if [ "$py" = "$js" ]; then
    PASS=$((PASS + 1))
    echo "  PASS: $desc"
  else
    FAIL=$((FAIL + 1))
    echo "  ✗ FAIL: $desc"
    diff <(printf '%s' "$py") <(printf '%s' "$js") | head -30
  fi
}

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# Case A — bare: no config anywhere.
mkdir -p "$TMP/a/cwd" "$TMP/a/home"
cmp_case "bare (no codescout)" "$TMP/a/cwd" "$TMP/a/home"

# Case B — .mcp.json declares a codescout server.
mkdir -p "$TMP/b/cwd" "$TMP/b/home"
cat > "$TMP/b/cwd/.mcp.json" <<'JSON'
{ "mcpServers": { "codescout": { "command": "/opt/bin/codescout", "args": ["start"] } } }
JSON
cmp_case ".mcp.json codescout server" "$TMP/b/cwd" "$TMP/b/home"

# Case C — routing override with block_reads + workspace_root (~ expansion).
mkdir -p "$TMP/c/cwd/.claude" "$TMP/c/home"
cat > "$TMP/c/cwd/.claude/codescout-companion.json" <<'JSON'
{ "server_name": "cs", "block_reads": false, "workspace_root": "~/ws" }
JSON
cmp_case "routing override (block_reads + workspace_root)" "$TMP/c/cwd" "$TMP/c/home"

# Case D — .codescout memories (sorted) + system-prompt + project.toml.
mkdir -p "$TMP/d/cwd/.codescout/memories" "$TMP/d/home"
echo "x" > "$TMP/d/cwd/.codescout/project.toml"
echo "b mem" > "$TMP/d/cwd/.codescout/memories/beta.md"
echo "a mem" > "$TMP/d/cwd/.codescout/memories/alpha.md"
echo "not md" > "$TMP/d/cwd/.codescout/memories/notes.txt"
echo "system prompt body" > "$TMP/d/cwd/.codescout/system-prompt.md"
cmp_case "memories + system-prompt + onboarding" "$TMP/d/cwd" "$TMP/d/home"

# Case E — user config (~/.claude.json) declares codescout, no CLAUDE_CONFIG_DIR.
mkdir -p "$TMP/e/cwd" "$TMP/e/home"
cat > "$TMP/e/home/.claude.json" <<'JSON'
{ "mcpServers": { "my-cs": { "command": "~/bin/codescout" } } }
JSON
cmp_case "user ~/.claude.json codescout (home-expanded binary)" "$TMP/e/cwd" "$TMP/e/home"

# Case F — CLAUDE_CONFIG_DIR set: profile config drives detection.
mkdir -p "$TMP/f/cwd" "$TMP/f/home" "$TMP/f/profile"
cat > "$TMP/f/profile/.claude.json" <<'JSON'
{ "mcpServers": { "codescout-sdd": { "command": "/usr/bin/codescout" } } }
JSON
cmp_case "CLAUDE_CONFIG_DIR profile config" "$TMP/f/cwd" "$TMP/f/home" "$TMP/f/profile"

# Case F2 — both files exist. Claude Code reads ${CLAUDE_CONFIG_DIR:-$HOME}/.claude.json and no other .claude.json
# (measured 2026-12-27), so a stray ~/.claude/.claude.json and another profile's ~/.claude.json name nothing.
binary_is() { # desc home ccd expected
  local got
  got="$(CWD="$TMP/f2/cwd" HOME="$2" CLAUDE_CONFIG_DIR="$3" node "$JS" --json | sed -n 's/.*"CS_BINARY": "\([^"]*\)".*/\1/p')"
  if [ "$got" = "$4" ]; then PASS=$((PASS + 1)); echo "  PASS: $1"
  else FAIL=$((FAIL + 1)); echo "  ✗ FAIL: $1 (got '$got', want '$4')"; fi
}
mkdir -p "$TMP/f2/cwd/.claude" "$TMP/f2/home/.claude" "$TMP/f2/profile"
echo '{ "mcpServers": { "codescout": { "command": "/stray/codescout" } } }' > "$TMP/f2/home/.claude/.claude.json"
echo '{ "mcpServers": { "codescout": { "command": "/real/codescout" } } }' > "$TMP/f2/home/.claude.json"
cmp_case "stray ~/.claude/.claude.json beside the real file" "$TMP/f2/cwd" "$TMP/f2/home"
binary_is "a stray ~/.claude/.claude.json is not read" "$TMP/f2/home" "" /real/codescout
echo '{ "server_name": "codescout" }' > "$TMP/f2/cwd/.claude/codescout-companion.json"
cmp_case "another profile's ~/.claude.json" "$TMP/f2/cwd" "$TMP/f2/home" "$TMP/f2/profile"
binary_is "with CLAUDE_CONFIG_DIR set, ~/.claude.json is not read" "$TMP/f2/home" "$TMP/f2/profile" ""

# Case G — a wrapper hides the word from command and args; the entry's key names the server.
mkdir -p "$TMP/g/cwd" "$TMP/g/home"
cat > "$TMP/g/cwd/.mcp.json" <<'JSON'
{ "mcpServers": { "codescout": { "command": "/opt/cs/bin/cs-mcp", "args": ["start"] } } }
JSON
cmp_case "wrapper command, codescout key" "$TMP/g/cwd" "$TMP/g/home"
if CWD="$TMP/g/cwd" HOME="$TMP/g/home" CLAUDE_CONFIG_DIR= node "$JS" --json | grep -q '"HAS_CODESCOUT": "true"'; then
  PASS=$((PASS + 1))
  echo "  PASS: wrapper command, codescout key is detected"
else
  FAIL=$((FAIL + 1))
  echo "  ✗ FAIL: wrapper command, codescout key is not detected"
fi

echo "  detect parity: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
