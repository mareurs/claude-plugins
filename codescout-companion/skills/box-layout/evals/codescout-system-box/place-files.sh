#!/usr/bin/env bash
set -eu
src="${CODESCOUT_REPO:-$HOME/work/claude/codescout}"
git clone --local --no-hardlinks -q "$src" . && git checkout -q 4bcdbc63f^
