#!/usr/bin/env bash
set -eu
src="${CODESCOUT_REPO:-$HOME/work/claude/codescout}"
if [[ ! -d "$src" ]]; then
  printf 'SKIP: Set CODESCOUT_REPO to the source repository. Directory missing: %s\n' "$src" >&2
  exit 77
fi
git clone --local --no-hardlinks -q "$src" . && git checkout -q 4bcdbc63f^
