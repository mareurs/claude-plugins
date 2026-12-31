#!/bin/sh
# A fake program of a test: runs the script `<name>.script` beside the symlink `<name>` that points
# here, with the interpreter that its first line names (tests/fake_exe/mod.rs makes both).
read -r first < "$0.script"
case "$first" in
  *python3*) exec python3 "$0.script" "$@" ;;
  *) exec /bin/sh "$0.script" "$@" ;;
esac
