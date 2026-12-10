"""Append an event to the shared Buddy history."""
from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

_PLUGIN_ROOT = Path(__file__).resolve().parent.parent
if str(_PLUGIN_ROOT) not in sys.path:
    sys.path.insert(0, str(_PLUGIN_ROOT))

from scripts import buddy_paths  # noqa: E402
from scripts.migrate_global import summons_lock  # noqa: E402


def append_event(specialist: str, action: str, *, lens: str | None = None) -> None:
    name = f"{specialist}:{lens}" if lens else specialist
    line = f"{int(time.time())}\t{name}\t{action}\n"
    log = buddy_paths.summons_log().resolve()
    with summons_lock(log):
        with log.open("a", encoding="utf-8") as file:
            file.write(line)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("summoned", "dismissed", "introspected"))
    parser.add_argument("specialist", help="specialist directory, or all")
    parser.add_argument("--lens")
    args = parser.parse_args(argv)
    if any(char in args.specialist or char in (args.lens or "") for char in "\t\r\n"):
        parser.error("specialist and lens must fit in one history record")
    try:
        append_event(args.specialist, args.action, lens=args.lens)
    except OSError:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
