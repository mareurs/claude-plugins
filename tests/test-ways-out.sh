#!/usr/bin/env bash
# tests/test-ways-out.sh — the way out that a refusal of our hooks names works, and every refusal has a case.
# The test is lib/ways-out.mjs, the table of cases lib/ways-out-cases.mjs. Without a codescout binary (CI) the calls go
# through the guards and are not run: the last lines say so.
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COVERAGE="$(mktemp -d "${TMPDIR:-/tmp}/ways-out-XXXXXX")"
trap 'rm -rf "$COVERAGE"' EXIT
H="$COVERAGE/home"
env -u CLAUDE_CODE_SESSION_ID -u CODESCOUT_SESSION HOME="$H" BUDDY_HOME="$H/.buddy" CLAUDE_CONFIG_DIR="$H/.claude" XDG_STATE_HOME="$H/state" NODE_V8_COVERAGE="$COVERAGE" \
  node --expose-internals "$ROOT/tests/lib/ways-out.mjs"
