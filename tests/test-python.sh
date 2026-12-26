#!/usr/bin/env bash
# tests/test-python.sh — runs tests/test_*.py (the eval harness, detect, rollout inventory) with pytest.
set -uo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 1
if ! python3 -c 'import pytest, yaml' >/dev/null 2>&1; then
  echo "SKIP: python3 has no pytest or no yaml — tests/test_*.py were NOT run"
  exit 0
fi
exec python3 -m pytest -q -p no:cacheprovider tests/test_*.py
