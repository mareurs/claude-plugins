#!/usr/bin/env python3
"""List the layout changes made since the last layout plan or record (source 3).

usage: layout_changes.py REPO --json

Prints {"mark": "<sha>" | null, "changes": [...]} and exits 0 (2 on a usage error).
The mark is the last commit that touched the newest layout plan file
(docs/boxes/runtime/runtime/YYYY-MM-DD-box-layout-YYYY-MM-DD.md) or docs/boxes/codescout/layout.
The layout ledger also supplies the mark when no plan exists. With neither path committed,
the mark is null and nothing is listed.
Each change, oldest first, has the keys:
  sha, date (YYYY-MM-DD), subject
  source   the collection that went away or came to be, as <box>/<collection>
  target   mv:<box>/<collection> | new:<template> <box>/<collection> | archive
A change is a collection readme (docs/boxes/<box>/<collection>/readme.md) that was
renamed (mv), added (new) or deleted (archive). Box-level readmes and edits make none.
The skill collections (recon, hygiene, pika, prompt-hamsa, layout of the codescout box)
are never counted.
"""
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

PLAN_GLOB = "docs/boxes/runtime/runtime/*-box-layout-*.md"
PLAN_NAME = re.compile(r"\d{4}-\d{2}-\d{2}-box-layout-\d{4}-\d{2}-\d{2}\.md")
LAYOUT_DIR = "docs/boxes/codescout/layout"
READMES = ("docs/boxes/*/readme.md", "docs/boxes/*/*/readme.md")
SKILL_COLLECTIONS = {
    "codescout/recon",
    "codescout/hygiene",
    "codescout/pika",
    "codescout/prompt-hamsa",
    "codescout/layout",
}
BOXES_DIR = "docs/boxes/"
SUPPORT_FOLDERS = {"files", "scripts", ".hidden"}
SEP = "\x01"


def git(repo, *args):
    done = subprocess.run(["git", "-c", "core.quotePath=false", "-C", str(repo), *args], capture_output=True, text=True)
    return done.stdout if done.returncode == 0 else ""


def address(path):
    """The address of the collection whose readme is `path`, else None.

    A collection sits at `<box>/<collection>` or below group folders, `<box>/<group>/…/<collection>`.
    A box readme and a readme below a support folder (`files`, `scripts`, `.hidden`) are no collection.
    """
    if not path.startswith(BOXES_DIR) or not path.endswith("/readme.md"):
        return None
    folders = path[len(BOXES_DIR):-len("/readme.md")].split("/")
    if len(folders) < 2 or any(f in SUPPORT_FOLDERS for f in folders[1:]):
        return None
    return "/".join(folders)


def template_of(repo, sha, path):
    """The single-line template name in the readme's frontmatter, else 'unknown'."""
    lines = git(repo, "show", f"{sha}:{path}").split("\n")
    if lines and lines[0].strip() == "---":
        for line in lines[1:]:
            if line.strip() == "---":
                break
            match = re.fullmatch(
                r"template:[ \t]*"
                r"""(?:"([^"]*)"|'([^']*)'|([^\s#'"].*?))"""
                r"(?:[ \t]+#.*)?[ \t]*",
                line,
            )
            if match:
                value = next(group for group in match.groups() if group is not None)
                return value.strip() or "unknown"
    return "unknown"


def find_mark(repo):
    plans = sorted(p for p in Path(repo).glob(PLAN_GLOB) if PLAN_NAME.fullmatch(p.name))
    mark_paths = [LAYOUT_DIR]
    if plans:
        mark_paths.append(plans[-1].relative_to(repo).as_posix())
    sha = git(repo, "log", "-1", "--format=%H", "--", *mark_paths).strip()
    return sha or None


def changes_since(repo, mark):
    out = git(
        repo, "log", f"{mark}..HEAD", "--reverse", "--name-status", "-M", "--date=short",
        f"--format={SEP}%H{SEP}%ad{SEP}%s", "--", *READMES,
    )
    changes = []  # (head, status, source address, target)
    head = None
    for line in out.split("\n"):
        if line.startswith(SEP):
            _, sha, date, subject = line.split(SEP, 3)
            head = (sha, date, subject)
            continue
        parts = line.split("\t")
        if head is None or len(parts) < 2:
            continue
        status, paths = parts[0][0], parts[1:]
        if status == "R" and len(paths) == 2:
            old, new = address(paths[0]), address(paths[1])
            if old and new:
                changes.append((head, "R", old, f"mv:{new}"))
            elif old:
                changes.append((head, "D", old, "archive"))
            elif new:
                changes.append((head, "A", new, f"new:{template_of(repo, head[0], paths[1])} {new}"))
        elif status == "A":
            new = address(paths[0])
            if new:
                changes.append((head, "A", new, f"new:{template_of(repo, head[0], paths[0])} {new}"))
        elif status == "D":
            old = address(paths[0])
            if old:
                changes.append((head, "D", old, "archive"))
    # A move plus a readme edit in one commit reads as D + A: pair them when exactly one
    # D and one A of that commit share the collection name.
    paired = []
    for sha in dict.fromkeys(c[0][0] for c in changes):
        mine = [c for c in changes if c[0][0] == sha]
        ds = [c for c in mine if c[1] == "D"]
        as_ = [c for c in mine if c[1] == "A"]
        if len(ds) == 1 and len(as_) == 1 and ds[0][2].split("/")[-1] == as_[0][2].split("/")[-1]:
            paired.append(((sha, ds[0][0][1], ds[0][0][2]), ds[0][2], f"mv:{as_[0][2]}"))
            mine = [c for c in mine if c[1] not in ("D", "A")]
        paired += [(c[0], c[2], c[3]) for c in mine]
    changes = paired
    result = []
    for (sha, date, subject), source, target in changes:
        named = target.rsplit(" ", 1)[-1].removeprefix("mv:")
        if source in SKILL_COLLECTIONS or named in SKILL_COLLECTIONS:
            continue
        result.append({"sha": sha, "date": date, "subject": subject, "source": source, "target": target})
    return result


def main(argv=None):
    ap = argparse.ArgumentParser(description="List layout changes since the last plan or record.")
    ap.add_argument("repo")
    ap.add_argument("--json", action="store_true", required=True)
    try:
        args = ap.parse_args(argv)
    except SystemExit as e:
        return 2 if e.code else 0
    top = subprocess.run(["git", "-C", args.repo, "rev-parse", "--show-toplevel"], capture_output=True, text=True)
    if top.returncode != 0 or Path(top.stdout.strip()).resolve() != Path(args.repo).resolve():
        print(f"layout_changes.py: {args.repo} is not the top of a git repository", file=sys.stderr)
        return 2
    mark = find_mark(args.repo)
    changes = changes_since(args.repo, mark) if mark else []
    json.dump({"mark": mark, "changes": changes}, sys.stdout, indent=2)
    sys.stdout.write("\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
