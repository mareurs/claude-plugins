#!/usr/bin/env bash
set -eu
src="${MRV_POC_REPO:-$HOME/work/stefanini/southpole/MRV-poc}"
git clone --local --no-hardlinks -q "$src" . && git checkout -q 8a7e7cf2
