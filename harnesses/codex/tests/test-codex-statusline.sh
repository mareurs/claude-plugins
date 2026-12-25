#!/usr/bin/env bash
# Tests of the Codex status line provider. tests/run-all.sh finds this file by its name.
set -euo pipefail
exec python3 "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/test_statusline.py"
