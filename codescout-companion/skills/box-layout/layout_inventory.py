#!/usr/bin/env python3
"""Survey the flat trackers and bug files of a repository: one row per source.

usage: layout_inventory.py REPO [--profile-dir DIR] [--stale-days 45] [--log-days 21] [--json]

Sources are the `*.md` files directly in REPO/docs/trackers/ and REPO/docs/issues/
(subfolders such as archive/ are skipped). Each row has the keys:
  path       repo-relative path
  shape      bug-file | session-log | ledger | document
  records    entry count (ledger, session-log) or null
  bytes      file size
  statuses   {first status token: count}; a bug file holds its own status token
  status     frontmatter `status:` value or null
  last_touch YYYY-MM-DD of the last work on the file, or "untracked": the newest of the commit
             that added it, the last commit that touched at most 5 files of docs/trackers/ and
             docs/issues/, and a date in its text no later than its last commit
  days_idle  whole days since last_touch (0 when untracked or uncommitted)
  readers    repo paths and `skill:<path under DIR>` entries that name the file
  archive    "idle-no-reader" | "terminal-status" | null
  defects    "uncommitted" (an edit of a tracked file), and "line N" for a heading or bold field
             that no parser reads: glued to a sentence, or after a literal `\\n`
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

HEADING = re.compile(r"^#{2,4} [A-Za-z]+-\d+ — ")
FENCE = re.compile(r"^\s*(?:(?:[-*+]|\d+[.)])\s+)?(`{3,}|~{3,})(.*)$")
SOURCE_DIRS = ("docs/trackers", "docs/issues")
EXCLUDED_READER_PREFIXES = (
    "docs/trackers/archive/",
    "docs/issues/archive/",
    "docs/superpowers/",
    "docs/plans/",
)
TERMINAL = {"fixed", "fixed-verified", "closed", "wontfix", "resolved", "done"}
KEYS = ["path", "shape", "records", "bytes", "statuses", "status", "last_touch", "days_idle", "readers", "archive", "defects"]
BULK_FILES = 5  # a commit that touches more tracker and bug files than this is no work on one of them
ISO_DATE = re.compile(r"(?<![\w-])20\d\d-\d\d-\d\d(?!\d|-\w|\.md)")  # not the date of a file name
CODE_SPAN = re.compile(r"(`+)(?!`).*?(?<!`)\1(?!`)")
UNREAD = re.compile(r"^#{1,6} .*\\n(?![a-z])|\\n(?:#{1,6} |\*\*[A-Z])|[.!?;)]#{2,6} [A-Z0-9]")
TOKEN_SPLIT = re.compile(r"\s+|[—–:(,;]|-(?=\s)")


def prose_lines(text):
    """(line number, line) of each line outside the frontmatter and the code fences."""
    lines = text.split("\n")
    start = 0
    if lines[0].strip() == "---" and re.match(r"[\w-]+:", "".join(lines[1:2])):
        start = next((i + 1 for i, ln in enumerate(lines[1:], 1) if ln.strip() == "---"), 0)
    fence = None
    for n, line in enumerate(lines[start:], start + 1):
        fm = FENCE.match(line)
        if fence is None:
            if fm and "`" not in fm[2]:
                fence = fm[1]
                continue
        elif fm and fm[1][0] == fence[0] and len(fm[1]) >= len(fence) and not fm[2].strip():
            fence = None
            continue
        if fence is None:
            yield n, line


def count_entries(text):
    """Entry headings outside a code fence; template headings (`F-N`) do not match."""
    return sum(1 for _, line in prose_lines(text) if HEADING.match(line))


def unread_lines(text):
    """`line N` for each line that holds a heading or bold field no parser reads."""
    return [f"line {n}" for n, line in prose_lines(text) if UNREAD.search(CODE_SPAN.sub("`x`", line))]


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


GIT = ["git", "--literal-pathspecs", "-c", "core.quotePath=false"]


def token_re(base):
    """The basename as a whole token: not glued to a longer name on either side."""
    return re.compile(r"(?<![\w.-])" + re.escape(base) + r"(?![\w-])")


def tracker_commits(repo):
    """{path: [(date, files of SOURCE_DIRS in that commit)]}, newest commit first."""
    p = run(GIT + ["-C", repo, "rev-parse", "--show-prefix"])
    prefix = p.stdout.rstrip("\n") if p else ""  # git log -c ignores --relative
    r = run(GIT + ["-C", repo, "log", "-c", "-z", "--name-only", "--format=%x01%cs", "--", *SOURCE_DIRS])
    out = {}
    for commit in r.stdout.split("\1")[1:] if r and r.returncode == 0 else []:
        date, *names = [part.strip("\n") for part in commit.split("\0") if part.strip("\n")]
        for name in names:
            out.setdefault(name.removeprefix(prefix), []).append((date, len(names)))
    return out


def uncommitted_files(repo):
    """(paths with an edit that is not committed, ok). ok is False when git gave no answer."""
    r = run(GIT + ["-C", repo, "diff", "-z", "--relative", "--name-only", "HEAD", "--", *SOURCE_DIRS])
    ok = bool(r and r.returncode == 0)
    return set(r.stdout.split("\0")) if ok else set(), ok


def last_touch(commits, text):
    """The date of the last work on a file; a bulk commit (a repoint in every log) is none."""
    if not commits:
        return "untracked"
    last = max(date for date, _ in commits)
    stated = {d for _, line in prose_lines(text) for d in ISO_DATE.findall(line) if d <= last and is_date(d)}
    return max({commits[-1][0]} | {date for date, files in commits if files <= BULK_FILES} | stated)


def is_date(value):
    try:
        return bool(datetime.date.fromisoformat(value))
    except ValueError:
        return False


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
    """(sorted reader paths, ok). ok is False when the search itself failed."""
    base = posixpath.basename(rel)
    r = run(GIT + ["-C", repo, "grep", "-n", "-I", "-F", "-z", "-e", base])
    if not r or r.returncode not in (0, 1):
        return [], False
    own_dir = posixpath.dirname(rel)
    tok = token_re(base)
    out = set()
    for rec in r.stdout.split("\n"):
        parts = rec.split("\0", 2)
        if len(parts) < 3:
            continue
        hit, text = parts[0], parts[2]
        if (hit == rel or posixpath.dirname(hit) == own_dir
                or hit.startswith(EXCLUDED_READER_PREFIXES) or not tok.search(text)):
            continue
        out.add(hit)
    return sorted(out), True


def installed_skill_roots(profile_dir):
    """Skill folders of the installed plugin versions, or None when the record is unusable."""
    try:
        with open(os.path.join(profile_dir, "plugins", "installed_plugins.json"),
                  encoding="utf-8", errors="replace") as f:
            plugins = json.load(f)["plugins"]
        roots = []
        for records in plugins.values():
            for rec in records if isinstance(records, list) else [records]:
                path = rec["installPath"]
                roots.append(os.path.join(profile_dir, path, "skills"))
        return roots
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return None


def load_skill_files(profile_dir):
    """([(path relative to DIR, lines)], ok) for the skills of the profile.

    Scans the installed plugin versions; falls back to the whole plugin cache when the
    install record is missing or unparsable. ok is False when a file could not be read.
    """
    out, ok = [], True
    roots = installed_skill_roots(profile_dir)
    if roots is None:
        roots = [os.path.join(profile_dir, "plugins", "cache")]
        need_skills_dir = True
    else:
        need_skills_dir = False

    def fail(_err):
        nonlocal ok
        ok = False

    for root in roots:
        if not os.path.isdir(root):
            continue
        for dirpath, _dirs, files in os.walk(root, onerror=fail):
            for name in files:
                full = os.path.join(dirpath, name)
                posix = full.replace(os.sep, "/")
                if not name.endswith(".md") or (need_skills_dir and "/skills/" not in posix):
                    continue
                if name == "migration.md" and os.path.basename(dirpath) == "references":
                    continue
                try:
                    with open(full, encoding="utf-8", errors="replace") as f:
                        lines = f.read().split("\n")
                except OSError:
                    ok = False
                    continue
                out.append((os.path.relpath(full, profile_dir).replace(os.sep, "/"),
                            strip_description(lines)))
    return out, ok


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
    """Skill files that name the basename on a line that is not a migration pointer."""
    base = posixpath.basename(rel)
    tok = token_re(base)
    # The substring test is first: the regex alone costs 0.5 s a tracker over the installed skills.
    return sorted("skill:" + p for p, lines in skill_files
                  if any(base in ln and tok.search(ln) and "references/migration.md" not in ln for ln in lines))


def survey(repo, profile_dir, stale_days, log_days):
    skill_files, skills_ok = load_skill_files(profile_dir)
    commits = tracker_commits(repo)
    uncommitted, diff_ok = uncommitted_files(repo)
    rows = []
    for d in SOURCE_DIRS:
        for p in sorted(Path(repo, d).glob("*.md")):
            if not p.is_file():
                continue
            rel = f"{d}/{p.name}"
            try:
                text = p.read_text(encoding="utf-8", errors="replace")
            except OSError:
                continue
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
            touched = last_touch(commits.get(rel), text)
            defects = (["uncommitted"] if rel in uncommitted else []) + unread_lines(text)
            idle = 0 if rel in uncommitted else days_idle(touched)
            repo_hits, repo_ok = repo_readers(repo, rel)
            readers = repo_hits + skill_readers(skill_files, rel)
            stok = first_token(status)
            archive = None
            if shape == "bug-file":
                if stok in TERMINAL:
                    archive = "terminal-status"
            elif (repo_ok and skills_ok and diff_ok and not readers and touched != "untracked" and stok != "template"
                  and idle >= (log_days if shape == "session-log" else stale_days)):
                archive = "idle-no-reader"
            rows.append({"path": rel, "shape": shape, "records": records, "bytes": p.stat().st_size, "statuses": statuses,
                         "status": status, "last_touch": touched, "days_idle": idle,
                         "readers": readers, "archive": archive, "defects": defects})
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
