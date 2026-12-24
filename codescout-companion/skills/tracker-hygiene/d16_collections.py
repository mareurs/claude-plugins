#!/usr/bin/env python3
"""List running collections that hold entries past their own stale_after (tracker-hygiene D16).

usage: d16_collections.py REPO [--json]

Reads `codescout box --json` and, per collection, `codescout box <address> list --json` (the live
entries). An entry is stale when its `status_since` (else `created`) is older than the
`stale_after: Nd` of its collection readme (30 days when the readme has none). An entry with no
date is never counted. The box `codescout` is skipped, because its collections have their own sweeps,
except `codescout/recon`, which has none; a `lesson` there stays open on purpose and is not counted.
A collection the root view marks as a problem is skipped and named on stderr.
Prints one tab-separated line per collection with a stale entry, most stale entries first:
address, lifecycle, live, stale, oldest age, and for a stream its `exit_when`. With --json, a list
of objects instead. Exit 1 when any collection is listed, 0 when none is, 2 on a usage error.
"""
import datetime
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

DEFAULT_STALE_DAYS = 30
SKIPPED_BOX = "codescout"
RECON = "codescout/recon"
SINCE = re.compile(r"^status_since:[ \t]*['\"]?(\d{4}-\d{2}-\d{2})", re.M)
CREATED = re.compile(r"^created:[ \t]*['\"]?(\d{4}-\d{2}-\d{2})", re.M)
STALE_AFTER = re.compile(r"^stale_after:[ \t]*(\d+)d\b", re.M)
EXIT_WHEN = re.compile(r"^exit_when:[ \t]*(.+?)[ \t]*$", re.M)
MAX_EXIT_CHARS = 160


def box(repo, *args):
    """Run `codescout box ...` in REPO and return its JSON answer, or None when it fails."""
    exe = shutil.which("codescout")
    if not exe:
        return None
    try:
        out = subprocess.run([exe, "box", *args], cwd=repo, capture_output=True, text=True, timeout=60)
        return json.loads(out.stdout) if out.returncode == 0 else None
    except (OSError, subprocess.TimeoutExpired, ValueError):
        return None


def head(path):
    """The frontmatter block of a markdown file, '' when there is none."""
    try:
        text = Path(path).read_text(encoding="utf-8", errors="replace")
    except OSError:
        return ""
    m = re.match(r"﻿?---\r?\n(.*?)\r?\n---", text, re.S)
    return m.group(1) if m else ""


def entry_date(front):
    m = SINCE.search(front) or CREATED.search(front)
    return datetime.date.fromisoformat(m.group(1)) if m else None


def inspect(repo, col, today):
    """One collection's row, or None when it has no stale entry."""
    listing = box(repo, col["address"], "list", "--json")
    if listing is None:
        print(f"d16: could not list {col['address']}", file=sys.stderr)
        return None
    entries = listing.get("entries") or []
    readme = head(Path(repo) / col["dir"] / "readme.md")
    m = STALE_AFTER.search(readme)
    limit = int(m.group(1)) if m else DEFAULT_STALE_DAYS
    ages = []
    for e in entries:
        if col["address"] == RECON and e.get("kind") == "lesson":
            continue
        d = entry_date(head(Path(repo) / e.get("path", "")))
        if d:
            ages.append((today - d).days)
    stale = [a for a in ages if a > limit]
    if not stale:
        return None
    exit_when = EXIT_WHEN.search(readme)
    return {
        "address": col["address"],
        "lifecycle": col.get("lifecycle", ""),
        "live": len(entries),
        "stale": len(stale),
        "stale_after_days": limit,
        "oldest_days": max(stale),
        "exit_when": exit_when.group(1).strip("'\"")[:MAX_EXIT_CHARS] if exit_when else "",
    }


def main(argv):
    args = [a for a in argv if a != "--json"]
    as_json = "--json" in argv
    if len(args) != 1:
        print("usage: d16_collections.py REPO [--json]", file=sys.stderr)
        return 2
    repo = os.path.abspath(args[0])
    root = box(repo, "--json")
    if root is None:
        print("d16: `codescout box --json` failed in " + repo, file=sys.stderr)
        return 2
    today = datetime.date.today()
    rows = []
    for col in root.get("collections", []):
        if col.get("box") == SKIPPED_BOX and col["address"] != RECON:
            continue
        if col.get("problem"):
            print(f"d16: skipped {col['address']}: {col['problem']}", file=sys.stderr)
            continue
        row = inspect(repo, col, today)
        if row:
            rows.append(row)
    rows.sort(key=lambda r: (-r["stale"], r["address"]))
    if as_json:
        print(json.dumps(rows, indent=1))
    else:
        for r in rows:
            line = (f"{r['address']}\t{r['lifecycle']}\tlive {r['live']}\t"
                    f"stale {r['stale']} (>{r['stale_after_days']}d)\toldest {r['oldest_days']}d")
            print(line + (f"\texit_when: {r['exit_when']}" if r["exit_when"] else ""))
    return 1 if rows else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
