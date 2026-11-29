#!/usr/bin/env python3
"""Survey the flat trackers and bug files of a repository: one row per source.

usage: layout_inventory.py REPO [--profile-dir DIR] [--stale-days 45] [--log-days 21] [--json]

Sources are the `*.md` files directly in REPO/docs/trackers/ and REPO/docs/issues/
(subfolders such as archive/ are skipped). Each row has the keys:
  path       repo-relative path
  shape      bug-file | session-log | ledger | document
  records    entry count (ledger, session-log) or null
  statuses   {first status token: count}; a bug file holds its own status token
  status     frontmatter `status:` value or null
  last_touch YYYY-MM-DD of the last commit, or "untracked"
  days_idle  whole days since last_touch (0 when untracked)
  readers    repo paths and `skill:<path under DIR>` entries that name the file
  archive    "idle-no-reader" | "terminal-status" | null
TSV is the default output (one header line); --json prints a list of row objects.
Exit 0 on a readable repo, 2 on a usage error.
"""
import argparse
import datetime
import json
import os
import posixpath
import re
import subprocess
import sys
from pathlib import Path

HEADING = re.compile(r"^## [A-Za-z]+-\d+ — ")
FENCE = re.compile(r"^(`{3,}|~{3,})(.*)$")
SOURCE_DIRS = ("docs/trackers", "docs/issues")
EXCLUDED_READER_PREFIXES = (
    "docs/trackers/archive/",
    "docs/issues/archive/",
    "docs/superpowers/",
    "docs/plans/",
)
TERMINAL = {"fixed", "fixed-verified", "closed", "wontfix", "resolved", "done"}
KEYS = ["path", "shape", "records", "statuses", "status", "last_touch", "days_idle", "readers", "archive"]
TOKEN_SPLIT = re.compile(r"\s+|[—–:(,;]|-(?=\s)")


def count_entries(text):
    """Entry headings outside a code fence; template headings (`F-N`) do not match."""
    n, fence = 0, None
    for line in text.split("\n"):
        fm = FENCE.match(line)
        if fence is None:
            if fm and "`" not in fm[2]:
                fence = fm[1]
                continue
        elif fm and fm[1][0] == fence[0] and len(fm[1]) >= len(fence) and not fm[2].strip():
            fence = None
            continue
        if fence is None and HEADING.match(line):
            n += 1
    return n


def frontmatter_status(text):
    """The `status:` value of the leading frontmatter block, quotes stripped, or None."""
    lines = text.split("\n")
    if not lines or lines[0].strip() != "---":
        return None
    for line in lines[1:]:
        if line.strip() == "---":
            break
        m = re.match(r"^status:\s*(.*?)\s*$", line)
        if m:
            value = m[1].strip().strip("\"'").strip()
            return value or None
    return None


def first_token(value):
    """Lower-cased first token of a status; `fixed-verified` stays one token."""
    if not value:
        return None
    for tok in TOKEN_SPLIT.split(value.strip().strip("\"'").lower()):
        if tok.strip("\"'"):
            return tok.strip("\"'")
    return None


def run(cmd, cwd=None):
    try:
        return subprocess.run(cmd, cwd=cwd, capture_output=True, text=True,
                              errors="replace", timeout=60)
    except (OSError, subprocess.SubprocessError):
        return None


def last_touch(repo, rel):
    r = run(["git", "-C", repo, "log", "-1", "--format=%cs", "--", rel])
    date = r.stdout.strip() if r and r.returncode == 0 else ""
    return date if re.fullmatch(r"\d{4}-\d{2}-\d{2}", date) else "untracked"


def days_idle(date):
    if date == "untracked":
        return 0
    today = datetime.datetime.now(datetime.timezone.utc).date()
    return max(0, (today - datetime.date.fromisoformat(date)).days)


def codescout_records(repo, rel):
    """(records, statuses) from `codescout trackers inventory`, or None when unavailable."""
    r = run(["codescout", "trackers", "inventory", rel, "--json", "--project", repo], cwd=repo)
    if not r or r.returncode != 0:
        return None
    try:
        records = json.loads(r.stdout)["sources"][0]["records"]
        statuses = {}
        for rec in records:
            tok = first_token(rec.get("raw_status")) or "none"
            statuses[tok] = statuses.get(tok, 0) + 1
        return len(records), statuses
    except (ValueError, KeyError, IndexError, TypeError, AttributeError):
        return None


def repo_readers(repo, rel):
    base = posixpath.basename(rel)
    r = run(["git", "-C", repo, "grep", "-l", "-I", "-F", "--", base])
    if not r or r.returncode not in (0, 1):
        return []
    own_dir = posixpath.dirname(rel)
    out = []
    for hit in r.stdout.split("\n"):
        hit = hit.strip()
        if (not hit or hit == rel or posixpath.dirname(hit) == own_dir
                or hit.startswith(EXCLUDED_READER_PREFIXES)):
            continue
        out.append(hit)
    return sorted(out)


def load_skill_files(profile_dir):
    """[(path relative to DIR, lines without the frontmatter description)] for profile skills."""
    out = []
    root = os.path.join(profile_dir, "plugins", "cache")
    for dirpath, _dirs, files in os.walk(root):
        for name in files:
            full = os.path.join(dirpath, name)
            posix = full.replace(os.sep, "/")
            if not name.endswith(".md") or "/skills/" not in posix:
                continue
            if name == "migration.md" and os.path.basename(dirpath) == "references":
                continue
            try:
                with open(full, encoding="utf-8", errors="replace") as f:
                    lines = f.read().split("\n")
            except OSError:
                continue
            out.append((os.path.relpath(full, profile_dir).replace(os.sep, "/"), strip_description(lines)))
    return out


def strip_description(lines):
    """Drop the frontmatter `description:` line and its continuation lines."""
    if not lines or lines[0].strip() != "---":
        return lines
    kept, in_desc, in_front = [lines[0]], False, True
    for line in lines[1:]:
        if in_front:
            if line.strip() == "---":
                in_front, in_desc = False, False
            elif re.match(r"^description:", line):
                in_desc = True
                continue
            elif in_desc and re.match(r"^\S[^:]*:", line):
                in_desc = False
            elif in_desc:
                continue
        kept.append(line)
    return kept


def skill_readers(skill_files, rel):
    base = posixpath.basename(rel)
    return sorted("skill:" + p for p, lines in skill_files if any(base in ln for ln in lines))


def survey(repo, profile_dir, stale_days, log_days):
    skill_files = load_skill_files(profile_dir)
    rows = []
    for d in SOURCE_DIRS:
        for p in sorted(Path(repo, d).glob("*.md")):
            if not p.is_file():
                continue
            rel = f"{d}/{p.name}"
            text = p.read_text(encoding="utf-8", errors="replace")
            status = frontmatter_status(text)
            headings = count_entries(text)
            if d == "docs/issues":
                shape = "bug-file"
            elif re.search(r"session-log", p.name):
                shape = "session-log"
            elif headings:
                shape = "ledger"
            else:
                shape = "document"
            records, statuses = None, {}
            if shape == "bug-file":
                tok = first_token(status)
                statuses = {tok: 1} if tok else {}
            elif shape in ("ledger", "session-log"):
                got = codescout_records(repo, rel)
                records, statuses = got if got else (headings, {})
            touched = last_touch(repo, rel)
            idle = days_idle(touched)
            readers = repo_readers(repo, rel) + skill_readers(skill_files, rel)
            stok = first_token(status)
            archive = None
            if shape == "bug-file":
                if stok in TERMINAL:
                    archive = "terminal-status"
            elif (not readers and touched != "untracked" and stok != "template"
                  and idle >= (log_days if shape == "session-log" else stale_days)):
                archive = "idle-no-reader"
            rows.append({"path": rel, "shape": shape, "records": records, "statuses": statuses,
                         "status": status, "last_touch": touched, "days_idle": idle,
                         "readers": readers, "archive": archive})
    return rows


def tsv_cell(value):
    if value is None:
        return ""
    if isinstance(value, dict):
        return ",".join(f"{k}:{v}" for k, v in value.items())
    if isinstance(value, list):
        return ",".join(value)
    return str(value)


def main(argv):
    ap = argparse.ArgumentParser(prog="layout_inventory.py")
    ap.add_argument("repo")
    ap.add_argument("--profile-dir", default=None)
    ap.add_argument("--stale-days", type=int, default=45)
    ap.add_argument("--log-days", type=int, default=21)
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args(argv)
    repo = os.path.abspath(os.path.expanduser(args.repo))
    if not os.path.isdir(repo):
        print(f"layout_inventory.py: not a directory: {args.repo}", file=sys.stderr)
        return 2
    profile = args.profile_dir or os.environ.get("CLAUDE_CONFIG_DIR") or os.path.expanduser("~/.claude")
    rows = survey(repo, os.path.expanduser(profile), args.stale_days, args.log_days)
    if args.json:
        print(json.dumps(rows, indent=1))
    else:
        print("\t".join(KEYS))
        for r in rows:
            print("\t".join(tsv_cell(r[k]) for k in KEYS))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
