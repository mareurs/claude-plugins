#!/usr/bin/env python3
"""Measure repository instruction candidates without printing their contents."""

import argparse
import json
import os
from pathlib import Path
import subprocess


HARNESSES = {
    "AGENTS.md": "codex",
    "AGENTS.override.md": "codex",
    "CLAUDE.md": "claude-code",
    "CLAUDE.local.md": "claude-code",
    ".codescout/system-prompt.md": "codescout",
}
PATHSPECS = [
    *(f":(glob)**/{name}" for name in HARNESSES),
    ":(glob)**/.claude/rules/**/*.md",
]


def git(directory, *args):
    return subprocess.check_output(
        ["git", "--no-optional-locks", "-C", os.fspath(directory), *args]
    )


def nul_records(output):
    return os.fsdecode(output).rstrip("\0").split("\0") if output else []


def describe(root, path, state):
    file = root / path
    candidate = file.name
    if file.parent.name == ".codescout" and candidate == "system-prompt.md":
        candidate = ".codescout/system-prompt.md"
    row = {
        "path": path,
        "harness": HARNESSES.get(candidate, "claude-code"),
        "state": state,
        "bytes": None,
        "characters": None,
    }
    try:
        resolved = file.resolve(strict=True)
        if not resolved.is_relative_to(root):
            row["unavailable"] = "target outside checkout"
            return row
        if not resolved.is_file():
            row["unavailable"] = "not a regular file"
            return row
        row["source"] = resolved.relative_to(root).as_posix()
        data = resolved.read_bytes()
    except (OSError, RuntimeError):
        row["unavailable"] = "missing or unreadable"
        return row
    row["bytes"] = len(data)
    try:
        row["characters"] = len(data.decode("utf-8"))
    except UnicodeDecodeError:
        row["unavailable"] = "character count requires UTF-8"
    return row


def inventory(root):
    tracked = set(nul_records(git(root, "ls-files", "-z", "--cached", "--", *PATHSPECS)))
    other = set(nul_records(git(root, "ls-files", "-z", "--others", "--exclude-standard", "--", *PATHSPECS)))
    local = {path for path in HARNESSES if (root / path).exists() or (root / path).is_symlink()}
    status = git(root, "status", "--porcelain=v1", "-z", "--no-renames", "--untracked-files=no", "--", *PATHSPECS)
    dirty = {entry[3:] for entry in nul_records(status)}
    return [
        describe(root, path, "dirty" if path in dirty else "clean" if path in tracked else "local")
        for path in sorted(tracked | other | local)
    ]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("repo", type=Path)
    args = parser.parse_args()
    root = Path(os.fsdecode(git(args.repo, "rev-parse", "--show-toplevel")).removesuffix("\n")).resolve()
    print(json.dumps({"surfaces": inventory(root)}))


if __name__ == "__main__":
    main()
