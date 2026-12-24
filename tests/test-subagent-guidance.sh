#!/bin/bash
# tests/test-subagent-guidance.sh
#
# Gate control is per-project + environment-sealed:
#   OPEN  → write_routing_config with an explicit server_name
#   CLOSE → seal HOME + CLAUDE_CONFIG_DIR, write no routing config
# Do NOT use write_mcp_json to open the gate: detect.mjs matches /codescout/
# against the server command/args, and that fixture's command is <dir>/fake-ce,
# so it leaves HAS_CODESCOUT=false. Every invocation seals HOME and
# CLAUDE_CONFIG_DIR — an unsealed call reads the developer's real config and
# passes on a configured box while failing on CI.
source "$(dirname "${BASH_SOURCE[0]}")/lib/fixtures.sh"

echo "── subagent-guidance ──"
HOOK="$HOOK_DIR/subagent-guidance.mjs"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$T/empty"
# These fixtures check Claude Code guidance even when the suite runs inside Codex.
GUIDANCE_HOST="$T/claude"
printf '#!/bin/bash\nnode "$@"\n' > "$GUIDANCE_HOST"
chmod +x "$GUIDANCE_HOST"

# Gate OPEN for $T/proj.
make_git_repo "$T/proj"
write_routing_config "$T/proj" '{"server_name":"codescout"}'

# Gate CLOSED for $T/bare (git repo, no routing config).
make_git_repo "$T/bare"

# A server that reads the companion's agent records creates this folder at start.
RECORDS="$T/state/codescout/agent_calls"
mkdir -p "$RECORDS"

# $PATH minus every directory that holds a `codescout`: the fixture must not see a host binary.
clean_path() {
  local d out="" IFS=:
  for d in $PATH; do
    [ -n "$d" ] && [ ! -x "$d/codescout" ] && out="${out:+$out:}$d"
  done
  printf '%s' "$out"
}

# run_hook <cwd> <agent_type> → raw stdout, env sealed so only the fixture decides. PATH holds no
# codescout unless the caller sets HOOK_PATH: the hook asks the binary whether a bugs box exists.
run_hook() {
  local _rc
  printf '{"cwd":"%s","agent_type":"%s","agent_id":"a1","session_id":"s1"}' "$1" "$2" \
    | PATH="${HOOK_PATH:-$(clean_path)}" HOME="$T" XDG_STATE_HOME="$T/state" CLAUDE_CONFIG_DIR="$T/empty" "$GUIDANCE_HOST" "$HOOK" 2>/dev/null
  _rc=$?
  return $_rc
}

# --- Exclusions. Gate is OPEN, so silence proves the exclusion, not the gate. ---
for at in Bash statusline-setup claude-code-guide; do
  OUT=$(run_hook "$T/proj" "$at")
  RC=$?
  if assert_no_output "$OUT"; then pass "$at agent: silent exit"
  else fail "$at agent: silent exit" "$OUT"; fi
  if check_rc "$RC"; then pass "$at agent: exits 0"
  else fail "$at agent: exits 0" "rc=$RC"; fi
done

# --- Positive control: without it, every exclusion case above could pass by
# --- the hook being globally silent.
OUT=$(run_hook "$T/proj" "general-purpose")
if [ -n "$OUT" ]; then pass "general-purpose + gate open: emits"
else fail "general-purpose + gate open: emits" "(empty)"; fi
if assert_context_contains "$OUT" "STEP 1 — load the tools"; then
  pass "emits the tool-loading step"
else fail "emits the tool-loading step" "$OUT"; fi
# The failure this guards: codescout tools are DEFERRED in a subagent, the deny text
# names tools the subagent cannot call, and nothing said to load them. 2026-11-23,
# session 0bed4486, agent a34a924618101b62e: six denied Reads, then a lost draft.
if assert_context_contains "$OUT" "ONE ToolSearch call: select:mcp__codescout__symbols" \
  && assert_context_contains "$OUT" "mcp__codescout__get_guide"; then
  pass "tools: names the ToolSearch call that loads them, get_guide included"
else fail "tools: names the ToolSearch call that loads them" "$OUT"; fi
if assert_context_contains "$OUT" "even when your brief names only Read and Write"; then
  pass "tools: overrides a brief that names only native tools"
else fail "tools: overrides a brief that names only native tools" "$OUT"; fi
if assert_context_contains "$OUT" "STEP 3 — pick the tool by what you do"; then
  pass "emits the capability map by intent"
else fail "emits the capability map by intent" "$OUT"; fi
for cap in "edit_code" "edit_file" "create_file" "run_command" "search_by_description" "references(symbol, path)"; do
  if assert_context_contains "$OUT" "$cap"; then pass "capability map names $cap"
  else fail "capability map names $cap" "$OUT"; fi
done
if assert_context_contains "$OUT" "run a long command in the foreground with timeout_secs"; then
  pass "run: says no wake reaches a subagent"
else fail "run: says no wake reaches a subagent" "$OUT"; fi

# --- Tracking work: a subagent is sent to the box CLI, and the hook names no get_guide topic
# --- that get_guide does not list (it lists box and scribe only).
if assert_context_contains "$OUT" "run \`codescout box\` for the boxes of this project"; then
  pass "tracking: points at codescout box"
else fail "tracking: points at codescout box" "$OUT"; fi
for gone in "project-activation-bootstrap" "untrusted-content" "CALL get_guide on it"; do
  if assert_context_contains "$OUT" "$gone"; then fail "guides: text no longer names $gone" "$OUT"
  else pass "guides: text no longer names $gone"; fi
done
if assert_context_contains "$OUT" "\"investigating\" (no live owner)" && assert_context_contains "$OUT" "\"zombie\" (a recurrence check, not a task)"; then
  pass "bug ledger: explains investigating and zombie"
else fail "bug ledger: explains investigating and zombie" "$OUT"; fi

# --- A project that keeps its bugs in a bugs box (`codescout box --project <root> bugs --json` says `shown`): the entries are
# --- catalog kind `entry`, so the old `doc find kind="bug"` query returns nothing for it (measured
# --- 2026-11-24, claude-plugins after the bug migration: 0 items, 3 live bugs). It must be told the
# --- box verb instead, with the same status meanings. A project without the box keeps the old query.
if assert_context_contains "$OUT" "\\\"kind\\\":\\\"bug\\\"" && ! assert_context_contains "$OUT" "codescout box bugs"; then
  pass "bug ledger: a project without a bugs box keeps the doc find query"
else fail "bug ledger: a project without a bugs box keeps the doc find query" "$OUT"; fi
make_git_repo "$T/boxproj"
write_routing_config "$T/boxproj" '{"server_name":"codescout"}'
make_git_repo "$T/oldproj"
write_routing_config "$T/oldproj" '{"server_name":"codescout"}'
# A fake codescout that answers the one call the hook makes. boxproj has a bugs box; oldproj gets the
# old-layout refusal (exit 0, no `shown`, what a repository gets before `codescout box migrate`); any other
# project gets a refusal with exit 2. No file or folder of the project decides anything.
mkdir -p "$T/bin"
cat > "$T/bin/codescout" <<EOF
#!/usr/bin/env bash
if [ "\$*" = "box --project $T/boxproj bugs --json" ]; then printf '{"shown":true,"key":"bugs"}'; exit 0; fi
if [ "\$*" = "box --project $T/oldproj bugs --json" ]; then printf '{"done":false,"not_done":"the boxes use the old layout (docs/trackers/<lifecycle>/); run codescout box migrate (a dry run) first"}'; exit 0; fi
echo 'NOT SHOWN — no box bugs'; exit 2
EOF
chmod +x "$T/bin/codescout"
BOX_PATH="$T/bin:$(clean_path)"
OUTB=$(HOOK_PATH="$BOX_PATH" run_hook "$T/boxproj" "general-purpose")
if assert_context_contains "$OUTB" "codescout box bugs list" && ! assert_context_contains "$OUTB" "\\\"kind\\\":\\\"bug\\\""; then
  pass "bug ledger: a project with a bugs box is sent to codescout box bugs list, not to kind=bug"
else fail "bug ledger: a project with a bugs box is sent to codescout box bugs list" "$OUTB"; fi
if assert_context_contains "$OUTB" "\"investigating\" (no live owner)" && assert_context_contains "$OUTB" "\"zombie\" (a recurrence check, not a task)" \
  && assert_context_contains "$OUTB" "Ledger checked:"; then
  pass "bug ledger (box): keeps the status meanings and the Ledger checked line"
else fail "bug ledger (box): keeps the status meanings and the Ledger checked line" "$OUTB"; fi
# The binary answers, and says no bugs box: the old query stays (a project with bug files; a refusal; the old layout).
for p in proj oldproj; do
  OUTN=$(HOOK_PATH="$BOX_PATH" run_hook "$T/$p" "general-purpose")
  if assert_context_contains "$OUTN" "\\\"kind\\\":\\\"bug\\\"" && ! assert_context_contains "$OUTN" "codescout box bugs"; then
    pass "bug ledger: $p (the binary shows no bugs box) keeps the doc find query"
  else fail "bug ledger: $p (the binary shows no bugs box) keeps the doc find query" "$OUTN"; fi
done
# A path no longer decides: a readme at the old place does not make a bugs box when the binary says there is none.
mkdir -p "$T/proj/docs/boxes/bugs/bugs"
printf -- '---\nkind: collection\ntitle: Bugs\n---\n' > "$T/proj/docs/boxes/bugs/bugs/readme.md"
OUTP=$(HOOK_PATH="$BOX_PATH" run_hook "$T/proj" "general-purpose")
if assert_context_contains "$OUTP" "\\\"kind\\\":\\\"bug\\\"" && ! assert_context_contains "$OUTP" "codescout box bugs"; then
  pass "bug ledger: a readme at the old path does not make a bugs box"
else fail "bug ledger: a readme at the old path does not make a bugs box" "$OUTP"; fi
rm -rf "$T/proj/docs"
# Without a binary on PATH even boxproj falls back to the old query, and the payload stays small.
OUTX=$(run_hook "$T/boxproj" "general-purpose")
if assert_context_contains "$OUTX" "\\\"kind\\\":\\\"bug\\\"" && ! assert_context_contains "$OUTX" "codescout box bugs"; then
  pass "bug ledger: no binary on PATH keeps the doc find query"
else fail "bug ledger: no binary on PATH keeps the doc find query" "$OUTX"; fi

# --- The scratch box pointer (docs/superpowers/specs/2026-11-29-scratch-box-pointer-design.md): one line,
# --- only when the parent's scratch box has open entries. The fake answers the scratch call of scrproj
# --- from a file, refuses everything else, and logs the session variables the child received.
make_git_repo "$T/scrproj"
write_routing_config "$T/scrproj" '{"server_name":"codescout"}'
ROOTS=$(cd "$T/scrproj" && git rev-parse --show-toplevel)
SF="$T/scratchfake"; mkdir -p "$SF" "$T/sbin"
cat > "$T/sbin/codescout" <<EOF
#!/usr/bin/env bash
if [ "\$*" = "box --project $ROOTS scratch list --json" ]; then
  echo "\${CLAUDE_CODE_SESSION_ID-}|\${CODEX_SESSION_ID-}" >> "$SF/env.log"
  [ -f "$SF/answer.json" ] || { echo 'NOT DONE — no such verb'; exit 2; }
  cat "$SF/answer.json"; exit 0
fi
echo 'NOT SHOWN — no box bugs'; exit 2
EOF
chmod +x "$T/sbin/codescout"
SCR_PATH="$T/sbin:$(clean_path)"
ctx_of() { printf '%s' "$1" | jq -r '.hookSpecificOutput.additionalContext' 2>/dev/null; }

printf '%s' '{"shown":true,"key":"scratch","entries":[{"status":"open"},{"status":"open"},{"status":"open"}]}' > "$SF/answer.json"; rm -f "$SF/env.log"
OUTS=$(HOOK_PATH="$SCR_PATH" run_hook "$T/scrproj" "general-purpose")
CTX=$(ctx_of "$OUTS"); BEFORE_LINE=${CTX%%parent session\'s scratch box*}; BEFORE_STEP1=${CTX%%STEP 1*}
if assert_context_contains "$OUTS" "STEP 0 — Before anything else, run \`codescout box scratch list\`: the parent session's scratch box has 3 open entries" \
  && [ ${#BEFORE_LINE} -lt ${#BEFORE_STEP1} ]; then
  pass "scratch: 3 open entries give the line first, as STEP 0, before STEP 1 (measured 2026-11-29: 11 of 12 subagents read the box; last in STEP 4, 0 of 17)"
else fail "scratch: 3 open entries give the line as STEP 0" "$OUTS"; fi
if [ "$(cat "$SF/env.log" 2>/dev/null)" = "s1|" ]; then
  pass "scratch: the child gets the hook's session id as CLAUDE_CODE_SESSION_ID only"
else fail "scratch: the child gets the hook's session id" "env.log: $(cat "$SF/env.log" 2>/dev/null)"; fi
if [ "${#OUTS}" -gt 0 ] && [ "${#OUTS}" -lt 5000 ]; then
  pass "scratch: with the line the payload is ${#OUTS} B, under the 5000 B cap"
else fail "scratch: payload with the line" "${#OUTS} B"; fi

printf '%s' '{"shown":true,"key":"scratch","entries":[]}' > "$SF/answer.json"
OUTS=$(HOOK_PATH="$SCR_PATH" run_hook "$T/scrproj" "general-purpose")
if ! assert_context_contains "$OUTS" "scratch box" && assert_context_contains "$OUTS" "STEP 4"; then
  pass "scratch: an empty parent box gives no line"
else fail "scratch: an empty parent box gives no line" "$OUTS"; fi

rm -f "$SF/answer.json"
OUTS=$(HOOK_PATH="$SCR_PATH" run_hook "$T/scrproj" "general-purpose")
if ! assert_context_contains "$OUTS" "scratch box" && assert_context_contains "$OUTS" "STEP 4" && assert_context_contains "$OUTS" "Verify at the bytes"; then
  pass "scratch: a binary without the verb gives no line; STEP 4 stays whole"
else fail "scratch: a binary without the verb gives no line" "$OUTS"; fi

# --- Gate CLOSED → silent, with the environment sealed (not ambient config). ---
OUT=$(run_hook "$T/bare" "general-purpose")
RC=$?
if assert_no_output "$OUT"; then pass "gate closed: silent exit"
else fail "gate closed: silent exit" "$OUT"; fi
if check_rc "$RC"; then pass "gate closed: exits 0"
else fail "gate closed: exits 0" "rc=$RC"; fi

# --- System prompt: a POINTER, never the text (gate open). The payload used to carry
# --- the file verbatim and went over Claude Code's ~10 KB inline cap on 27% of
# --- subagent starts (measured 2026-11-23), so the routing rules never arrived.
make_system_prompt "$T/proj"
OUT=$(run_hook "$T/proj" "general-purpose")
if assert_context_contains "$OUT" "SYSTEM PROMPT CONTENT"; then
  fail "system prompt: must NOT be inlined" "$OUT"
else pass "system prompt: not inlined"; fi
if assert_context_contains "$OUT" 'read_file(path=".codescout/system-prompt.md")'; then
  pass "system prompt: pointer names the file"
else fail "system prompt: pointer names the file" "$OUT"; fi
# No system prompt on disk → no pointer to a file that is not there. Positive control
# first: the same fixture must emit, or the absence below proves nothing.
make_git_repo "$T/nosp"
write_routing_config "$T/nosp" '{"server_name":"codescout"}'
OUT=$(run_hook "$T/nosp" "general-purpose")
if [ -n "$OUT" ] && assert_context_contains "$OUT" "STEP 1 — load the tools"; then
  pass "no system prompt: fixture still emits"
else fail "no system prompt: fixture still emits" "(empty or no STEP 1)"; fi
if assert_context_contains "$OUT" "system-prompt.md"; then
  fail "no system prompt: must NOT point at one" "$OUT"
else pass "no system prompt: no pointer"; fi

# --- Bootstrap paragraph. $T/proj is a git repo, so root == its toplevel. ---
PROJ_ROOT=$(git -C "$T/proj" rev-parse --show-toplevel)
OUT=$(run_hook "$T/proj" "general-purpose")
if assert_context_contains "$OUT" "PROJECT BOOTSTRAP:"; then
  pass "bootstrap: marker present"
else fail "bootstrap: marker present" "$OUT"; fi
if assert_context_contains "$OUT" "path=\"$PROJ_ROOT\""; then
  pass "bootstrap: names the project root"
else fail "bootstrap: names the project root" "$OUT"; fi
# --- Pin the verb, not just the two substrings separately: "PROJECT BOOTSTRAP:"
# --- and path="$PROJ_ROOT" are asserted above but are free to land on
# --- different tool calls with a different action= (e.g. action="reset")
# --- and still pass both. Assert the call as one contiguous substring.
if assert_context_contains "$OUT" "workspace(action=\"activate\", path=\"$PROJ_ROOT\")"; then
  pass "bootstrap: pins the activate verb"
else fail "bootstrap: pins the activate verb" "$OUT"; fi
if assert_context_contains "$OUT" "if your task names a different project root"; then
  pass "bootstrap: exception wording present"
else fail "bootstrap: exception wording present" "$OUT"; fi

# --- cwd is a SUBDIRECTORY → must name the toplevel, not the subdir. A subdir
# --- path would not match .cs-worktree-pending's location and so would never
# --- release worktree-write-guard.
mkdir -p "$T/proj/nested/deeper"
# detect.mjs's routing-config lookup checks cwd ONLY, no upward search (see
# findRoutingConfig in detect.mjs) — so the subdir needs its own routing
# config or the gate is CLOSED and the hook exits silently before our root
# resolution ever runs, making this case vacuous instead of exercising it.
write_routing_config "$T/proj/nested/deeper" '{"server_name":"codescout"}'
OUT=$(run_hook "$T/proj/nested/deeper" "general-purpose")
if assert_context_contains "$OUT" "path=\"$PROJ_ROOT\""; then
  pass "subdir cwd: names repo toplevel"
else fail "subdir cwd: names repo toplevel" "$OUT"; fi
if assert_context_contains "$OUT" "path=\"$T/proj/nested/deeper\""; then
  fail "subdir cwd: must NOT name the subdir" "$OUT"
else pass "subdir cwd: does not name the subdir"; fi

# --- Worktree cwd → fires, and names the WORKTREE root, not the main repo.
# --- The worktree needs its own routing config: detect reads it from cwd.
make_worktree "$T/proj" "$T/wt"
write_routing_config "$T/wt" '{"server_name":"codescout"}'
WT_ROOT=$(git -C "$T/wt" rev-parse --show-toplevel)
OUT=$(run_hook "$T/wt" "general-purpose")
if assert_context_contains "$OUT" "PROJECT BOOTSTRAP:"; then
  pass "worktree: bootstrap fires"
else fail "worktree: bootstrap fires" "$OUT"; fi
if assert_context_contains "$OUT" "workspace(action=\"activate\", path=\"$WT_ROOT\")"; then
  pass "worktree: activates the worktree root"
else fail "worktree: activates the worktree root" "$OUT"; fi
if assert_context_contains "$OUT" "moves only your own project"; then
  pass "worktree: says activate is safe"
else fail "worktree: says activate is safe" "$OUT"; fi
if assert_context_contains "$OUT" "path=\"$PROJ_ROOT\""; then
  fail "worktree: must NOT name the main repo" "$OUT"
else pass "worktree: does not name the main repo"; fi

# --- A SUBDIRECTORY of the worktree names the toplevel, never the raw cwd.
mkdir -p "$T/wt/sub/dir"
write_routing_config "$T/wt/sub/dir" '{"server_name":"codescout"}'
OUT=$(run_hook "$T/wt/sub/dir" "general-purpose")
if assert_context_contains "$OUT" "path=\"$WT_ROOT\""; then
  pass "worktree subdir: names the toplevel"
else fail "worktree subdir: names the toplevel" "$OUT"; fi
if assert_context_contains "$OUT" "path=\"$T/wt/sub/dir\""; then
  fail "worktree subdir: must NOT name the raw cwd" "$OUT"
else pass "worktree subdir: does not name the raw cwd"; fi

# --- A server that makes no records folder would move every caller on activate: pin.
OUT=$(run_hook "$T/wt" "general-purpose")
if assert_context_contains "$OUT" "to work in, activate that path instead." \
  && assert_context_contains "$OUT" "activate the original root again before you finish"; then
  pass "isolated: the foreign-root exception and the restore rule"
else fail "isolated: the foreign-root exception and the restore rule" "$OUT"; fi
rmdir "$RECORDS"
OUT=$(run_hook "$T/wt" "general-purpose")
if assert_context_contains "$OUT" "workspace=\"$WT_ROOT\""; then
  pass "old server worktree: pins the worktree root"
else fail "old server worktree: pins the worktree root" "$OUT"; fi
if assert_context_contains "$OUT" "workspace(action=\"activate\", path="; then
  fail "old server worktree: must NOT tell the subagent to activate" "$OUT"
else pass "old server worktree: does not tell the subagent to activate"; fi
OUT=$(run_hook "$T/proj" "general-purpose")
if assert_context_contains "$OUT" "pin every call with workspace="; then
  pass "old server: the foreign-root exception pins"
else fail "old server: the foreign-root exception pins" "$OUT"; fi
if assert_context_contains "$OUT" "moves only your own project"; then
  fail "old server: must NOT say activate is safe" "$OUT"
else pass "old server: does not say activate is safe"; fi
mkdir -p "$RECORDS"

# --- Codex names no agent to the server: its worktree subagent pins, and never activates.
# A script named `codex` is the nearest host ancestor (isCodexHost reads comm, Linux only).
if [ -r /proc/self/comm ]; then
  cp "$GUIDANCE_HOST" "$T/codex"
  OUT=$(GUIDANCE_HOST="$T/codex" run_hook "$T/wt" "general-purpose")
  if assert_context_contains "$OUT" "workspace=\"$WT_ROOT\""; then
    pass "codex worktree: pins the worktree root"
  else fail "codex worktree: pins the worktree root" "$OUT"; fi
  if assert_context_contains "$OUT" "workspace(action=\"activate\", path="; then
    fail "codex worktree: must NOT tell the subagent to activate" "$OUT"
  else pass "codex worktree: does not tell the subagent to activate"; fi
  if assert_context_contains "$OUT" "edit_code, edit_file, create_file"; then
    pass "codex worktree: the pin covers the write tools"
  else fail "codex worktree: the pin covers the write tools" "$OUT"; fi
fi

# --- Memories present → a COUNT, not the names. The names used to be inlined (2 KB on
# --- a 40-memory project) and the subagent still had to read the ones it needed.
# --- Assert on "patterns", NOT "arch": "arch" is a substring of "architecture" which
# --- the bullet itself contains, so it would not discriminate.
# --- Dedicated fixture ($T/mem), not $T/proj: $T/proj is read by earlier
# --- assertions (bootstrap paragraph, subdir cwd, worktree) and mutating it
# --- here would make those order-dependent on this block running after them.
make_git_repo "$T/mem"
write_routing_config "$T/mem" '{"server_name":"codescout"}'
make_memories "$T/mem"
OUT=$(run_hook "$T/mem" "general-purpose")
if assert_context_contains "$OUT" "project memories exist: memory(action=\"list\")"; then
  pass "memories: states a count and the list call"
else fail "memories: states a count and the list call" "$OUT"; fi
if assert_context_contains "$OUT" "patterns"; then
  fail "memories: must NOT inline the topic names" "$OUT"
else pass "memories: topic names are not inlined"; fi
# --- The literal substring memory(action="list") is REQUIRED in the fallback
# --- branch and FORBIDDEN in the inline branch, so asserting on that literal
# --- is a tripwire in both directions (any rewording of either branch's
# --- "don't call list" phrasing evades a substring check trivially). Assert
# --- instead on the fallback bullet's own distinctive phrase, which is unique
# --- to that branch and appears nowhere in the inline bullet: this tests that
# --- the inline bullet REPLACED the fallback rather than being appended
# --- alongside it, which is the behavior that actually matters here.
if assert_context_contains "$OUT" "then read the topics matching your task"; then
  fail "memories: inline bullet must replace the fallback, not append to it" "$OUT"
else pass "memories: inline bullet replaces the fallback"; fi

# --- No memories → fallback to today's wording verbatim. $T/nomem is a separate
# --- fixture so the memories written above cannot leak into it.
make_git_repo "$T/nomem"
write_routing_config "$T/nomem" '{"server_name":"codescout"}'
OUT=$(run_hook "$T/nomem" "general-purpose")
if assert_context_contains "$OUT" 'memory(action="list")'; then
  pass "no memories: falls back to list"
else fail "no memories: falls back to list" "$OUT"; fi
if assert_context_contains "$OUT" "project memories exist"; then
  fail "no memories: must NOT emit the inline header" "$OUT"
else pass "no memories: no inline header"; fi
# --- Pin the sentinel phrase at its source. The "memories: inline bullet
# --- replaces the fallback" case above depends on "then read the topics
# --- matching your task" being unique to the fallback bullet, but nothing
# --- asserted that phrase is actually PRESENT there — a fallback reword
# --- could silently disarm that other assertion. Assert it here, on the
# --- fallback branch itself.
if assert_context_contains "$OUT" "then read the topics matching your task"; then
  pass "no memories: fallback sentinel phrase present"
else fail "no memories: fallback sentinel phrase present" "$OUT"; fi

# --- Empty memories dir → also fallback. Exercises HAS_CS_MEMORIES' computation
# --- rather than only the missing-directory path.
make_git_repo "$T/emptymem"
write_routing_config "$T/emptymem" '{"server_name":"codescout"}'
mkdir -p "$T/emptymem/.codescout/memories"
OUT=$(run_hook "$T/emptymem" "general-purpose")
if assert_context_contains "$OUT" 'memory(action="list")'; then
  pass "empty memories dir: falls back to list"
else fail "empty memories dir: falls back to list" "$OUT"; fi
if assert_context_contains "$OUT" "project memories exist"; then
  fail "empty memories dir: must NOT emit the inline header" "$OUT"
else pass "empty memories dir: no inline header"; fi

# --- Whitespace-only memory name → the trim guard must still fall back.
# --- A memory file named " .md" (one leading space, then the extension)
# --- makes detect.mjs report HAS_CS_MEMORIES=true with CS_MEMORY_NAMES=" "
# --- (name.slice(0,-3) of " .md" is a single space) -- non-empty as a raw
# --- string, so an untrimmed guard would take the inline branch and render
# --- a degenerate header with no topic names. Covers the trim guard in
# --- subagent-guidance.mjs, which had zero test coverage before this case.
make_git_repo "$T/whitespacemem"
write_routing_config "$T/whitespacemem" '{"server_name":"codescout"}'
mkdir -p "$T/whitespacemem/.codescout/memories"
echo "# space" > "$T/whitespacemem/.codescout/memories/ .md"
OUT=$(run_hook "$T/whitespacemem" "general-purpose")
if assert_context_contains "$OUT" 'memory(action="list")'; then
  pass "whitespace-only memory name: falls back to list"
else fail "whitespace-only memory name: falls back to list" "$OUT"; fi
if assert_context_contains "$OUT" "project memories exist"; then
  fail "whitespace-only memory name: must NOT emit the inline header" "$OUT"
else pass "whitespace-only memory name: no inline header"; fi

# --- Memories box (`docs/boxes/memories/*`, codescout ADR 2026-12-21) → directs subagents to
# --- `codescout box memories` even when `.codescout/memories/onboarding.md` is still present,
# --- and neither branch hardcodes deleted legacy topic names (`architecture`, `gotchas`).
make_git_repo "$T/boxmem"
write_routing_config "$T/boxmem" '{"server_name":"codescout"}'
mkdir -p "$T/boxmem/.codescout/memories" "$T/boxmem/docs/boxes/memories/core"
echo "# onboarding" > "$T/boxmem/.codescout/memories/onboarding.md"
printf -- '---\ntype: memory\n---\n' > "$T/boxmem/docs/boxes/memories/core/readme.md"
OUT=$(run_hook "$T/boxmem" "general-purpose")
if assert_context_contains "$OUT" 'codescout box memories list' \
   && ! assert_context_contains "$OUT" 'project memories exist' \
   && ! assert_context_contains "$OUT" 'memory(action="list")' \
   && ! assert_context_contains "$OUT" 'usually pay off'; then
  pass "memories box: points subagent to codescout box memories list without legacy topic bait"
else fail "memories box: points subagent to codescout box memories list" "$OUT"; fi

# Partially migrated repo (`memories/core` + non-onboarding `.codescout/memories/gotchas.md`) notes remaining topic count.
echo "# gotchas" > "$T/boxmem/.codescout/memories/gotchas.md"
OUT=$(run_hook "$T/boxmem" "general-purpose")
if assert_context_contains "$OUT" 'codescout box memories list' \
   && assert_context_contains "$OUT" '+ 1 topic via memory(action="list")'; then
  pass "memories box (partial migration): notes remaining legacy topic count"
else fail "memories box (partial migration): notes remaining legacy topic count" "$OUT"; fi

# --- Non-git cwd → the `|| cwd` fallback. Every fixture above is a git repo,
# --- so root always resolved via `git rev-parse --show-toplevel`; a plain
# --- directory (no make_git_repo) exercises the fallback branch instead.
# --- HAS_CODESCOUT is decided purely by the routing config (findRoutingConfig
# --- reads .claude/codescout-companion.json off cwd, no git involved — see
# --- detect.mjs), so a subagent dispatched into a non-git cwd with
# --- user-level codescout config is a normal, reachable case, not a fixture
# --- artifact.
mkdir -p "$T/nogit"
write_routing_config "$T/nogit" '{"server_name":"codescout"}'
OUT=$(run_hook "$T/nogit" "general-purpose")
if assert_context_contains "$OUT" "PROJECT BOOTSTRAP:"; then
  pass "non-git cwd: bootstrap still fires"
else fail "non-git cwd: bootstrap still fires" "$OUT"; fi
if assert_context_contains "$OUT" "path=\"$T/nogit\""; then
  pass "non-git cwd: names the cwd itself"
else fail "non-git cwd: names the cwd itself" "$OUT"; fi

# --- Output budget. Claude Code replaces a hook payload of about 10 KB or more with a
# --- ~2 KB preview and a bare file path. Measured 2026-11-23 over 1,959 SubagentStart
# --- payloads: 536 (27%) were replaced; the largest inline one was 10,076 chars and the
# --- smallest replaced one 9.8 KB. For a subagent that means the briefing silently stops
# --- arriving. The old hook injected the system-prompt verbatim plus every memory name
# --- (12.2 KB on the codescout repo), and its test used a 12,000 B cap, which sat ABOVE
# --- the real cap and so could not fail where it mattered.
# ---
# --- The payload is now a pointer, so its size must NOT depend on any file the user
# --- edits. Two assertions: a hard cap far under CC's, and independence from the inputs.
# --- If this fails, a file's TEXT is being copied into the payload: point at it instead.
# --- See docs/issues/archive/2026-09-01-reload-block-inlines-45kb-over-the-hook-stdout-cap.md
SP="$T/proj/.codescout/system-prompt.md"
mkdir -p "$(dirname "$SP")"
head -c 4900 /dev/zero | tr '\0' 'x' > "$SP"
OUT_SMALL=$(run_hook "$T/proj" "general-purpose")
BYTES_SMALL=${#OUT_SMALL}
if [ "$BYTES_SMALL" -gt 0 ] && [ "$BYTES_SMALL" -lt 5000 ]; then
  pass "output budget: ${BYTES_SMALL} B, under the 5000 B cap (CC cuts at about 10000)"
else
  fail "output budget" "emitted ${BYTES_SMALL} B (want 0 < n < 5000; empty means the hook went silent and the bound proves nothing)"
fi

# Independence: a 20 KB system-prompt and 60 memories must not move the size by more than
# the few bytes a larger memory COUNT adds. A payload that copies either file fails here.
head -c 20000 /dev/zero | tr '\0' 'y' > "$SP"
mkdir -p "$T/proj/.codescout/memories"
for i in $(seq 1 60); do echo "# m$i" > "$T/proj/.codescout/memories/memory-topic-number-$i.md"; done
OUT_BIG=$(run_hook "$T/proj" "general-purpose")
BYTES_BIG=${#OUT_BIG}
DELTA=$((BYTES_BIG - BYTES_SMALL))
if [ "$BYTES_BIG" -gt 0 ] && [ "$DELTA" -lt 100 ]; then
  pass "output budget: independent of the prompt file and memory list (${BYTES_SMALL} B -> ${BYTES_BIG} B)"
else
  fail "output budget: independence" "a 20 KB prompt and 60 memories moved the payload ${BYTES_SMALL} B -> ${BYTES_BIG} B (delta ${DELTA}); a file's text is being copied in"
fi
# Positive control for the memory count: the 60 memories must be SEEN, or the delta
# above says nothing about memories.
if assert_context_contains "$OUT_BIG" "60 project memories exist"; then
  pass "output budget: the 60-memory fixture was read (count shown)"
else fail "output budget: the 60-memory fixture was read" "no '60 project memories exist' in the payload"; fi
rm -f "$SP"
rm -rf "$T/proj/.codescout/memories"

print_summary "subagent-guidance"
