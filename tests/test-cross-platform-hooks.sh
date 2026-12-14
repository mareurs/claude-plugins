#!/usr/bin/env bash
# tests/test-cross-platform-hooks.sh
#
# Smoke test for the hook path/interpreter handling that lets the plugins run on
# Linux, macOS, AND Windows (Git Bash). It exercises:
#   1. the python/python3 interpreter shim
#   2. cygpath -m PLUGIN_ROOT conversion (Git Bash only; self-skips elsewhere)
#   3. buddy statusline.py running via the resolved interpreter + (converted) path
#   4. codescout-companion detect-tools.sh sourcing (runs detect.py via the shim)
#   5. a real buddy hook executing end-to-end via the Node launcher (isolated HOME + CWD)
#   6. .gitattributes doing its job: no CRLF in tracked .sh/.py/.mjs
#
# Runs in tests/run-all.sh on Linux and in CI
# (.github/workflows/cross-platform-hooks.yml) on ubuntu/macos/windows.
# Exit 0 = every check passed or safely skipped.
set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
pass=0
fail=0
ok()   { echo "  PASS: $1"; pass=$((pass + 1)); }
bad()  { echo "  FAIL: $1"; fail=$((fail + 1)); }
skip() { echo "  SKIP: $1"; }

echo "── cross-platform-hooks ($(uname -s)) ──"

# Apply the same cygpath conversion the hooks apply (no-op off Git Bash).
winpath() {
  if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else printf '%s' "$1"; fi
}

# 1. interpreter shim resolves to a runnable Python (the hooks' exact expression)
PYTHON="$(command -v python3 || command -v python || echo python3)"
if "$PYTHON" -c "import sys; sys.exit(0)" 2>/dev/null; then
  ok "python shim resolves to a runnable interpreter ($PYTHON)"
else
  bad "python shim did not resolve to a runnable interpreter (got '$PYTHON')"
fi

# 2. cygpath -m converts the repo root to a native (drive-letter) Windows path
if command -v cygpath >/dev/null 2>&1; then
  conv="$(cygpath -m "$ROOT")"
  case "$conv" in
    [A-Za-z]:/*) ok "cygpath -m yields a Windows path ($conv)" ;;
    *)           bad "cygpath -m did not yield a drive path ($conv)" ;;
  esac
else
  skip "cygpath absent (not Git Bash) — PLUGIN_ROOT conversion is a no-op here"
fi

# 3. buddy statusline.py runs via the resolved interpreter from the (converted) path
SELF="$(winpath "$ROOT/buddy/scripts")"
if printf '%s' '{}' | "$PYTHON" "$SELF/statusline.py" >/dev/null 2>&1; then
  ok "buddy statusline.py runs via resolved interpreter + path"
else
  bad "buddy statusline.py failed via resolved interpreter + path"
fi

# 4. detect-tools.sh sources cleanly (runs detect.py via cygpath + the shim)
if ( CWD="$ROOT"; . "$ROOT/codescout-companion/hooks/detect-tools.sh" ) >/dev/null 2>&1; then
  ok "codescout-companion detect-tools.sh sources + runs detect.py"
else
  bad "codescout-companion detect-tools.sh failed to source"
fi

# 5. a real buddy hook executes end-to-end via the Node launcher → Python
#    dispatcher (the cross-platform path). Proves node resolves a Python
#    interpreter and PLUGIN_ROOT reaches Python's sys.path so the
#    `from scripts...` imports resolve. Node is guaranteed wherever Claude Code
#    runs; if absent here we skip rather than fail.
# Fixture project boundaries keep state out of TMPDIR's ancestor projects.
tmp="$(mktemp -d 2>/dev/null || mktemp -d -t cphooks)"
mkdir -p "$tmp/.git"
ev='{"session_id":"ci-smoke","cwd":"'"$(winpath "$tmp")"'","tool_name":"Read","tool_input":{},"prompt":"hi"}'
if ! command -v node >/dev/null 2>&1; then
  skip "node absent — buddy launcher end-to-end check requires Node (Claude Code ships it)"
elif printf '%s' "$ev" | HOME="$tmp" node "$ROOT/buddy/hooks/run.mjs" post-tool-use >/dev/null 2>&1; then
  ok "buddy hook runs end-to-end via node launcher → python dispatcher"
else
  bad "buddy hook failed end-to-end via node launcher"
fi
rm -rf "$tmp" 2>/dev/null || true

# 5b. launcher exit-code + interpreter-probe semantics (all require node).
#     Every `cwd` below goes through `winpath()` before it's embedded in JSON —
#     Claude Code itself hands hooks a native Windows path on Windows, never a
#     raw Git-Bash `/tmp/...` one, so feeding the launcher a raw `mktemp -d`
#     path was testing a shape that never occurs in production. Measured
#     2026-09-06: a raw path silently fails to write `.buddy/.current_session_id`
#     (buddy still creates the `.buddy` dir, just not the file inside it, at
#     whatever location Windows-native Python resolves the un-translated path
#     to); the same event with `cygpath -m` applied writes correctly. Bash-side
#     reads (`cat "$t2/..."`) keep the untranslated var — bash understands its
#     own mktemp path natively; only the JSON handed to node/python needs the
#     translation.
if command -v node >/dev/null 2>&1; then
  LAUNCH="$ROOT/buddy/hooks/run.mjs"

  # (a) the dispatcher actually RAN (side effect written) — not a silent no-op.
  t2="$(mktemp -d 2>/dev/null || mktemp -d -t cphooks)"
  mkdir -p "$t2/.git"
  printf '%s' '{"session_id":"cp-se","cwd":"'"$(winpath "$t2")"'"}' | node "$LAUNCH" session-start >/dev/null 2>&1
  if [ "$(cat "$t2/.buddy/.current_session_id" 2>/dev/null)" = "cp-se" ]; then
    ok "launcher: dispatcher ran (pointer written)"
  else
    bad "launcher: dispatcher did not write state (silent no-op)"
  fi
  rm -rf "$t2" 2>/dev/null || true

  # (b) buddy registers no PreToolUse hook; a session that registered one earlier still
  #     sends it, and the launcher answers it with exit 0 and no output.
  t3="$(mktemp -d 2>/dev/null || mktemp -d -t cphooks)"
  mkdir -p "$t3/.git"
  rc=0
  out="$(printf '%s' '{"session_id":"blk","cwd":"'"$(winpath "$t3")"'","tool_name":"Read"}' \
    | BUDDY_CS_JUDGE_ENABLED=true BUDDY_JUDGE_BLOCK=true node "$LAUNCH" pre-tool-use 2>&1)" || rc=$?
  [ "$rc" -eq 0 ] && [ -z "$out" ] && ok "launcher: pre-tool-use is a no-op (exit 0, no output)" \
    || bad "launcher: pre-tool-use not a no-op (rc=$rc out=$out)"
  rm -rf "$t3" 2>/dev/null || true

  # (b2) an event outside buddy's four starts NO interpreter: stub interpreters on PATH
  #      record every start, and a pre-tool-use call must leave the record empty.
  stubs="$(mktemp -d 2>/dev/null || mktemp -d -t cphooks)"
  for py in python3 python py; do
    printf '#!/bin/sh\necho "$0 $*" >> "%s/starts.log"\nexit 0\n' "$stubs" > "$stubs/$py"
    chmod +x "$stubs/$py"
  done
  : > "$stubs/starts.log"
  printf '%s' '{}' | PATH="$stubs:$PATH" node "$LAUNCH" pre-tool-use >/dev/null 2>&1 || true
  if [ ! -s "$stubs/starts.log" ]; then
    ok "launcher: pre-tool-use starts no interpreter"
  else
    bad "launcher: pre-tool-use started an interpreter: $(cat "$stubs/starts.log")"
  fi
  # control: a known event does start one, so the stub setup can see a start.
  printf '%s' '{}' | PATH="$stubs:$PATH" node "$LAUNCH" post-tool-use >/dev/null 2>&1 || true
  if [ -s "$stubs/starts.log" ]; then
    ok "launcher: control, post-tool-use starts the interpreter"
  else
    bad "launcher: control, the stub interpreter saw no start for post-tool-use"
  fi
  rm -rf "$stubs" 2>/dev/null || true

  # (c) malformed stdin fails open (exit 0). Its fallback cwd is also isolated.
  bad_stdin="$(mktemp -d 2>/dev/null || mktemp -d -t cphooks)"
  mkdir -p "$bad_stdin/.git"
  rc=0
  (
    cd "$bad_stdin" || exit 1
    printf 'not json' | HOME="$bad_stdin" node "$LAUNCH" session-start
  ) >/dev/null 2>&1 || rc=$?
  [ "$rc" -eq 0 ] && ok "launcher: malformed stdin fails open (exit 0)" \
    || bad "launcher: malformed stdin rc=$rc"
  rm -rf "$bad_stdin" 2>/dev/null || true

  # (d) a nonzero-exiting `python3` (Windows Store-alias-stub analogue) must NOT
  #     disable buddy — the probe skips it and falls through to a real python.
  if command -v python >/dev/null 2>&1; then
    stub="$(mktemp -d 2>/dev/null || mktemp -d -t cpstub)"
    printf '#!/bin/sh\nexit 9009\n' > "$stub/python3"; chmod +x "$stub/python3"
    t4="$(mktemp -d 2>/dev/null || mktemp -d -t cphooks)"
    mkdir -p "$t4/.git"
    printf '%s' '{"session_id":"cp-stub","cwd":"'"$(winpath "$t4")"'"}' \
      | PATH="$stub:$PATH" node "$LAUNCH" session-start >/dev/null 2>&1
    if [ "$(cat "$t4/.buddy/.current_session_id" 2>/dev/null)" = "cp-stub" ]; then
      ok "launcher: skips a nonzero-exiting python3 stub, uses real python"
    else
      bad "launcher: nonzero python3 stub disabled buddy (probe regression)"
    fi
    rm -rf "$stub" "$t4" 2>/dev/null || true
  else
    skip "no real \`python\` besides python3 — stub-fallthrough check skipped"
  fi

  # (d2) the launcher must start the interpreter ONCE per hook call. It used to
  #      spawn a probe (`python3 -c ''`) before the dispatcher; where `python3` is
  #      a pyenv shim each start costs ~55 ms of shim overhead (measured 78 ms vs
  #      23 ms for the real binary), paid on every PreToolUse/PostToolUse. Count
  #      successful interpreter starts at Node's spawn boundary. Native Windows
  #      resolution bypasses an extensionless shell wrapper on PATH.
  if command -v python3 >/dev/null 2>&1; then
    cnt="$(mktemp -d 2>/dev/null || mktemp -d -t cpcnt)"
    t6="$(mktemp -d 2>/dev/null || mktemp -d -t cphooks)"
    mkdir -p "$t6/.git"
    printf '%s' '{"session_id":"cp-once","cwd":"'"$(winpath "$t6")"'"}' \
      | CPH_COUNTER_PATH="$(winpath "$cnt/calls")" node --require "$(winpath "$ROOT/tests/lib/count-python-starts.cjs")" "$LAUNCH" session-start >/dev/null 2>&1
    calls="$(wc -l < "$cnt/calls" 2>/dev/null | tr -d ' ')"
    if [ "$calls" = "1" ] && [ "$(cat "$t6/.buddy/.current_session_id" 2>/dev/null)" = "cp-once" ]; then
      ok "launcher: starts python once per hook call (no probe spawn)"
    else
      bad "launcher: python started ${calls:-0} times per hook call (expected 1, probe regression)"
    fi
    rm -rf "$cnt" "$t6" 2>/dev/null || true
  else
    skip "no python3 on PATH — single-spawn check skipped"
  fi

  # (e) a missing PyYAML must NOT disable SessionStart. consolidate.py imports
  #     yaml at module level; hook_entry.run_session_start now guards that
  #     import separately from its other, unrelated setup (PPID index, core
  #     state write) so an ImportError there costs only consolidation nudges.
  #     Regression pin: for two months (2026-07-09 .. 2026-09-05) this guard
  #     was absent, hook_dispatch.main()'s blanket except swallowed the
  #     ImportError, and SessionStart silently wrote nothing on any CI runner
  #     whose bare `setup-python` never installs PyYAML — no test failed.
  yaml_stub="$(mktemp -d 2>/dev/null || mktemp -d -t cpyaml)"
  printf 'raise ImportError("no module named yaml")\n' > "$yaml_stub/yaml.py"
  t5="$(mktemp -d 2>/dev/null || mktemp -d -t cphooks)"
  mkdir -p "$t5/.git"
  printf '%s' '{"session_id":"cp-noyaml","cwd":"'"$(winpath "$t5")"'"}' \
    | PYTHONPATH="$yaml_stub" node "$LAUNCH" session-start >/dev/null 2>&1
  if [ "$(cat "$t5/.buddy/.current_session_id" 2>/dev/null)" = "cp-noyaml" ]; then
    ok "launcher: SessionStart survives a missing PyYAML"
  else
    bad "launcher: missing PyYAML silently disabled SessionStart"
  fi
  rm -rf "$yaml_stub" "$t5" 2>/dev/null || true
else
  skip "node absent — launcher exit-code/probe checks require Node"
fi

# 5c. sdd spec-guard denies a source write in a strict project with no approved
#     plan (the deny is the JSON permissionDecision on stdout, exit 0). The temp
#     project carries a bare .git dir: the hook finds the main checkout by it.
if ! command -v node >/dev/null 2>&1; then
  skip "node absent — sdd spec-guard check requires Node"
else
  sp="$(mktemp -d 2>/dev/null || mktemp -d -t cpsdd)"
  mkdir -p "$sp/.git" "$sp/.sdd" "$sp/src"
  printf '%s' '{"enforcement":"strict"}' > "$sp/.sdd/config.json"
  spayload='{"hook_event_name":"PreToolUse","tool_name":"Write","cwd":"'"$(winpath "$sp")"'","tool_input":{"file_path":"'"$(winpath "$sp")"'/src/a.ts","content":"x"}}'
  sout="$(printf '%s' "$spayload" | node "$ROOT/sdd/hooks/spec-guard.mjs" 2>/dev/null || true)"
  if printf '%s' "$sout" | grep -q '"hookEventName":"PreToolUse"' \
    && printf '%s' "$sout" | grep -q '"permissionDecision":"deny"'; then
    ok "sdd spec-guard denies a source write in a strict project with no approved plan"
  else
    bad "sdd spec-guard did not deny a source write (stdout: $sout)"
  fi
  rm -rf "$sp" 2>/dev/null || true
fi

# 6. .gitattributes guard: no CRLF in tracked shell/python scripts. On a Windows
#    checkout this fails loudly if `*.sh text eol=lf` ever stops working.
crlf="$(git -C "$ROOT" grep -lI "$(printf '\r')" -- '*.sh' '*.py' '*.mjs' 2>/dev/null || true)"
if [ -z "$crlf" ]; then
  ok "no CRLF in tracked .sh/.py/.mjs (LF enforced by .gitattributes)"
else
  bad "CRLF found in tracked scripts: $crlf"
fi

echo "── cross-platform-hooks: $pass passed, $fail failed ──"
[ "$fail" -eq 0 ]
