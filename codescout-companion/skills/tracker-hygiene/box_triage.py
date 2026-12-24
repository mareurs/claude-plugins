#!/usr/bin/env python3
"""Close many entries of one box from a table, after showing the evidence that each row cites.

usage: box_triage.py REPO ADDRESS TABLE [--apply]

TABLE holds one tab-separated line per entry: key, status, where, reason.
  status  a terminal status of the box (done, dropped), or `keep` to leave the entry open
  where   the evidence: `path` or `path:line` (relative to REPO, or absolute), `[[key]]` of a box
          entry of REPO, or `-`; several are joined with `; `
  reason  one line; it becomes the Closed section, followed by `Evidence: <where>`

Without --apply nothing is written: the script prints, per row, the text that `where` points at, so
that you can see whether it says what the reason claims. With --apply it closes the rows through
`codescout box ADDRESS close` and prints one commit command. Both stop with `NOT DONE` and write
nothing when a row is malformed, a key is not a live entry, or a cited file, line or entry does not
exist. Live entries that the table leaves out are counted. `promoted` is refused: it needs a target,
so use `codescout box ADDRESS promote <key> --to ...`.
Exit 0 done, 1 when a close failed, 2 NOT DONE.
"""
import json
import os
import re
import subprocess
import sys
from pathlib import Path

WIDTH = 220
LINK = re.compile(r"^\[\[([^\]]+)\]\]$")
PLACE = re.compile(r"^(.*?)(?::(\d+)(?:-\d+)?)?$")


def box(repo, *args, text=None):
    return subprocess.run(["codescout", "box", *args], cwd=repo, input=text, capture_output=True, text=True)


def read_table(path):
    """The rows of the table and the problems found in it."""
    rows, problems = [], []
    for n, line in enumerate(Path(path).read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        cells = [c.strip() for c in line.split("\t")]
        if len(cells) != 4 or not all(cells):
            problems.append(f"line {n}: {len(cells)} columns; needs 4, none empty: key, status, where, reason")
            continue
        if cells[1] == "promoted":
            problems.append(f"line {n}: `promoted` needs a target; use `codescout box <address> promote {cells[0]} --to ...`")
            continue
        rows.append(cells)
    keys = [r[0] for r in rows]
    problems += [f"{k}: in the table more than once" for k in sorted({k for k in keys if keys.count(k) > 1})]
    return rows, problems


def evidence(repo, where):
    """(shown lines, problem lines) for the `where` cell of one row."""
    shown, problems = [], []
    if where == "-":
        return ["no evidence cited"], []
    for part in where.split("; "):
        link = LINK.match(part)
        if link:
            key = link.group(1).split(":")[0]
            hits = sorted((repo / "docs" / "boxes").rglob(f"{key}.md"))
            if hits:
                title = re.search(r"^title:\s*(.+)$", hits[0].read_text(encoding="utf-8", errors="replace"), re.M)
                shown.append(f"{part} = {title.group(1)[:WIDTH] if title else hits[0].name}")
            else:
                problems.append(f"no entry {part}")
            continue
        name, number = PLACE.match(part).groups()
        target = repo / os.path.expanduser(name)
        if not target.is_file():
            problems.append(f"no file {name}")
            continue
        if not number:
            shown.append(f"{part} = (whole file)")
            continue
        lines = target.read_text(encoding="utf-8", errors="replace").splitlines()
        if not 1 <= int(number) <= len(lines):
            problems.append(f"{name} has {len(lines)} lines, not {number}")
            continue
        text = " ".join(x.strip() for x in lines[int(number) - 1:int(number) + 1])
        shown.append(f"{part} = {text[:WIDTH]}")
    return shown, problems


def not_done(problems):
    print("NOT DONE — nothing was written:")
    print("\n".join(f"  {p}" for p in problems))
    return 2


def main(argv):
    args = [a for a in argv if a != "--apply"]
    if len(args) != 3 or any(a.startswith("-") for a in args):
        print("usage: box_triage.py REPO ADDRESS TABLE [--apply]", file=sys.stderr)
        return 2
    repo, address, table = Path(args[0]).resolve(), args[1], Path(args[2]).resolve()
    if not table.is_file():
        return not_done([f"no table {table}"])
    listing = box(repo, address, "list", "--json")
    try:
        live = {e["key"]: e["path"] for e in json.loads(listing.stdout)["entries"]}
    except (ValueError, KeyError, TypeError):
        return not_done([f"`codescout box {address} list --json` gave no entries: {(listing.stdout + listing.stderr).strip()[:300]}"])
    rows, problems = read_table(table)
    problems += [f"{r[0]}: not a live entry of {address}" for r in rows if r[0] not in live]
    shown = {}
    for key, _, where, _ in rows:
        shown[key], bad = evidence(repo, where)
        problems += [f"{key}: {b}" for b in bad]
    if problems:
        return not_done(problems)
    closing = [r for r in rows if r[1] != "keep"]
    left_out = len(set(live) - {r[0] for r in rows})
    tally = f"{len(closing)} to close, {len(rows) - len(closing)} to keep, {left_out} live entries not in the table"
    if "--apply" not in argv:
        for key, status, _, reason in rows:
            print(f"{key}  {status}: {reason}")
            print("\n".join(f"    {s}" for s in shown[key]))
        print(f"{tally}; nothing was written. Close them with --apply.")
        return 0
    closed, failed = [], []
    for key, status, where, reason in closing:
        text = reason if where == "-" else f"{reason}\n\nEvidence: {where}"
        out = box(repo, address, "close", key, status, "--text", "reason", "-", text=text)
        if out.returncode == 0:
            closed.append(live[key])
        else:
            failed.append(f"{key}: {(out.stdout + out.stderr).strip()[-300:]}")
    print(f"closed {len(closed)} of {len(closing)}; {left_out} live entries were not in the table")
    if failed:
        print("failed:\n" + "\n".join(f"  {f}" for f in failed))
    if closed:
        paths = table.with_suffix(".paths")
        paths.write_text("\n".join(closed) + "\n", encoding="utf-8")
        print(f"commit it:  git -C {repo} add --pathspec-from-file={paths} && git -C {repo} commit "
              f"--pathspec-from-file={paths} -m \"docs(boxes): {address}: close {len(closed)} entries\"")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
