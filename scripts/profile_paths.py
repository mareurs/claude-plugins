"""Read the release profile rosters from the environment or the checkout's .env."""

import json
import os
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
DEFAULTS = {
    "CLAUDE_PROFILES": ("CLAUDE_CONFIG_DIR", "~/.claude"),
    "CODEX_PROFILES": ("CODEX_HOME", "~/.codex"),
}


def profile_paths(key: str) -> list[Path]:
    raw = os.environ.get(key)
    if raw is None:
        try:
            lines = (REPO / ".env").read_text(encoding="utf-8").splitlines()
        except FileNotFoundError:
            lines = []
        for line in lines:
            name, sep, value = line.partition("=")
            if sep and name.strip() == key:
                raw = value.strip()
                break

    if raw is None:
        config_dir, default = DEFAULTS[key]
        return [Path(os.environ.get(config_dir) or default).expanduser().absolute()]

    entries = json.loads(raw)
    if not isinstance(entries, list) or not entries:
        raise ValueError(f"{key} must be a nonempty JSON array of profile paths")

    paths = []
    for entry in entries:
        if not isinstance(entry, str) or not entry or any(c in entry for c in "\n\r\0"):
            raise ValueError(f"{key} must contain nonempty paths on a single line")
        path = Path(entry).expanduser()
        if not path.is_absolute():
            raise ValueError(f"{key} paths must be absolute or start with ~")
        if path not in paths:
            paths.append(path)
    return paths


if __name__ == "__main__":
    key = sys.argv[1]
    try:
        print(*profile_paths(key), sep="\n")
    except (OSError, RuntimeError, ValueError) as exc:
        print(f"{key}: {exc}", file=sys.stderr)
        sys.exit(2)
