#!/usr/bin/env bash
# Fail-open agy hook wrapper for codescout-companion.
set -euo pipefail
EVENT="${1:-}"
if ! command -v node >/dev/null 2>&1; then
  if [ "$EVENT" = "pre-tool-use" ]; then
    echo '{"decision":"allow"}'
  else
    echo '{}'
  fi
  exit 0
fi
exec node "./hooks/agy-bridge.mjs" "$EVENT"
