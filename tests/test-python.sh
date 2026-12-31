#!/usr/bin/env bash
# tests/test-python.sh — runs with pytest tests/test_*.py (the eval harness, detect, rollout inventory)
# and each other tracked */tests/test_*.py: the scripts of the boxes and of the skills.
# One pytest for each folder, because several hold a test file of one name. Not here: buddy/tests
# (scripts/lib-buddy-pytest.sh), the harnesses (their own test-*.sh) and the frictions box
# (test-frictions-box.sh).
set -uo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 1
if ! python3 -c 'import pytest, yaml' >/dev/null 2>&1; then
  echo "SKIP: python3 has no pytest or no yaml — tests/test_*.py and the tests of the box and skill scripts were NOT run"
  exit 0
fi
FOLDERS="$(git ls-files -- '*/tests/test_*.py' ':!buddy/tests' ':!harnesses' ':!docs/boxes/quality/frictions' | sed 's|/[^/]*$||' | sort -u)"
[ -n "$FOLDERS" ] || { echo "FAIL: git lists no */tests/test_*.py"; exit 1; }
RC=0
python3 -m pytest -q -p no:cacheprovider tests/test_*.py || RC=1
while IFS= read -r folder; do
  echo "$folder"
  python3 -m pytest -q -p no:cacheprovider "$folder" || RC=1
done <<< "$FOLDERS"
exit "$RC"
