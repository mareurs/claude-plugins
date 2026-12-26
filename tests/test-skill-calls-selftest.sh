#!/usr/bin/env bash
# tests/test-skill-calls-selftest.sh — the scorers of tests/acceptance/skill-calls/run.py, without a model.
#
# The runs themselves cost money and are started by hand (see run.py). Here each scorer must say FAIL before the skill's
# work is done and PASS after the same calls are made by hand, so this also shows that the installed codescout still takes
# the calls that spec-drift, /sdd:review and context-miner name.
set -uo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 1
if ! command -v "${CODESCOUT_BIN:-codescout}" >/dev/null 2>&1; then
  echo "SKIP: no codescout binary on PATH"
  exit 0
fi
exec python3 tests/acceptance/skill-calls/run.py selftest
