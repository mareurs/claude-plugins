#!/usr/bin/env bash
set -eu
cs="${CODESCOUT_REPO:-$HOME/work/claude/codescout}"
git init -q .
mkdir -p docs/trackers tests
printf '/.codescout/derived.db*\n' > .gitignore
cat > docs/trackers/open-questions.md <<'MD'
# Open questions

## Q-1 — Which database for the cache?

status: open

Redis or SQLite; undecided.

## Q-2 — Do we version the export format?

status: answered

Yes, with a `format` field.

## Q-3 — Who owns the nightly job?

status: open

No owner yet.
MD
cp "$cs/tests/test_box_verbs_write_only_through_the_door.py" tests/
git add -A
git -c user.name=eval -c user.email=eval@example.invalid commit -q -m "initial"
