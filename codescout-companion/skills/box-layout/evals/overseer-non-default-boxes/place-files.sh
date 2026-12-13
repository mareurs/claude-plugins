#!/usr/bin/env bash
set -eu
src="${OVERSEER_REPO:-$HOME/work/claude/overseer}"
git clone --local --no-hardlinks -q "$src" . && git checkout -q 8d57c402
