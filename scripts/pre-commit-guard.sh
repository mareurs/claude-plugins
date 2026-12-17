#!/usr/bin/env bash
# scripts/pre-commit-guard.sh — git pre-commit hook for OSS boundary hygiene.
#
# Runs scripts/check-oss-boundary.py --staged to prevent private sibling tokens
# or broken cross-repo box citations from entering the public repository.
# Override: SKIP_OSS_BOUNDARY_CHECK=1.
#
# Install: ./scripts/install-hooks.sh

set -euo pipefail

if [ "${SKIP_OSS_BOUNDARY_CHECK:-0}" = "1" ]; then
  exit 0
fi

REPO_ROOT="$(git rev-parse --show-toplevel)"
exec python3 "$REPO_ROOT/scripts/check-oss-boundary.py" --repo "$REPO_ROOT" --staged
