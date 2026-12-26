#!/usr/bin/env bash
set -eu
src="${REPORT_POC_REPO:-}"
if [[ ! -d "$src" ]]; then
  printf 'SKIP: Set REPORT_POC_REPO to the source repository. Directory missing: %s\n' "$src" >&2
  exit 77
fi
git clone --local --no-hardlinks -q "$src" . && git checkout -q 8a7e7cf2
