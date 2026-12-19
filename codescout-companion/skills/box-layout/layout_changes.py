#!/usr/bin/env python3
"""Survey collection changes or save the reviewed Git boundary (source 3).

usage: layout_changes.py REPO --json | --checkpoint COMMIT

A survey prints {"mark": "<sha>" | null, "through": "<sha>" | null, "changes": [...]}.
The mark comes from the committed checkpoint or the first committed plan or ledger activity.
`through` is the snapshot used by this survey. After all of its changes are accounted for,
pass that commit to --checkpoint and commit the exact path printed by the tool.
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

DATE_GLOB = "[0-9]" * 4 + "-" + "[0-9]" * 2 + "-" + "[0-9]" * 2
PLAN_PATH = f":(glob)docs/boxes/runtime/runtime/{DATE_GLOB}-box-layout-{DATE_GLOB}.md"
LAYOUT_DIR = "docs/boxes/codescout/layout"
CHECKPOINT = f"{LAYOUT_DIR}/files/.layout-reviewed-through"
COMMIT_ID = re.compile(r"[0-9a-f]{40}(?:[0-9a-f]{24})?")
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


def find_mark(repo, head):
    """Use the first committed plan or ledger activity to bootstrap older checkouts."""
    commits = git(repo, "log", "--reverse", "--format=%H", head, "--", PLAN_PATH, LAYOUT_DIR)
    return next(iter(commits.splitlines()), None)

def committed_checkpoint(repo, head):
    through = git(repo, "show", f"{head}:{CHECKPOINT}").strip()
    if through and (
        not COMMIT_ID.fullmatch(through)
        or git(repo, "merge-base", through, head).strip() != through
    ):
        raise ValueError(f"{CHECKPOINT} does not name a commit in the current history")
    return through or None


def write_checkpoint(repo, through):
    path = repo / CHECKPOINT
    if not (repo / LAYOUT_DIR).is_dir() or not path.resolve().is_relative_to(repo):
        raise ValueError("the checkout must contain the codescout/layout collection")
    path.parent.mkdir(exist_ok=True)
    lock = path.with_suffix(".lock")
    try:
        file = lock.open("x", encoding="utf-8")
    except FileExistsError as error:
        raise ValueError(f"{lock.relative_to(repo)} exists; check for an active checkpoint write") from error

    replaced = False
    try:
        with file:
            head = git(repo, "rev-parse", "--verify", "HEAD").strip()
            if not COMMIT_ID.fullmatch(through) or git(repo, "merge-base", through, head).strip() != through:
                raise ValueError("--checkpoint must name the full surveyed commit in the current history")
            previous = committed_checkpoint(repo, head)
            if previous and git(repo, "merge-base", through, previous).strip() == through:
                return None
            lock_path = lock.relative_to(repo).as_posix()
            dirty = git(
                repo, "status", "--porcelain", "--untracked-files=normal", "--", LAYOUT_DIR,
                f":(exclude){CHECKPOINT}", f":(exclude){lock_path}",
            )
            if dirty:
                raise ValueError(f"{LAYOUT_DIR} has uncommitted changes; finish recording before checkpointing")
            if git(repo, "status", "--porcelain", "--untracked-files=normal", "--", CHECKPOINT):
                if path.is_file() and path.read_text(encoding="utf-8").strip() == through:
                    return CHECKPOINT
                raise ValueError(f"{CHECKPOINT} already has local changes")
            file.write(through + "\n")

        lock.replace(path)
        replaced = True
        return CHECKPOINT
    finally:
        if not replaced:
            lock.unlink(missing_ok=True)


def changes_since(repo, mark, head):
    out = git(
        repo, "log", f"{mark}..{head}", "--reverse", "--name-status", "-M", "--date=short",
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
    ap = argparse.ArgumentParser(description="Survey collection changes and save a reviewed checkpoint.")
    ap.add_argument("repo")
    mode = ap.add_mutually_exclusive_group(required=True)
    mode.add_argument("--json", action="store_true")
    mode.add_argument("--checkpoint", metavar="COMMIT")
    try:
        args = ap.parse_args(argv)
    except SystemExit as error:
        return 2 if error.code else 0

    repo = Path(args.repo).resolve()
    top = git(repo, "rev-parse", "--show-toplevel").strip()
    if not top or Path(top).resolve() != repo:
        print(f"layout_changes.py: {args.repo} is not the top of a git repository", file=sys.stderr)
        return 2

    head = git(repo, "rev-parse", "--verify", "HEAD").strip()
    try:
        if args.checkpoint is not None:
            path = write_checkpoint(repo, args.checkpoint)
            if path:
                print(f"Commit {path} by exact path.")
            else:
                print("The committed checkpoint already covers the survey.")
            return 0
        previous = committed_checkpoint(repo, head) if head else None
    except (OSError, ValueError) as error:
        print(f"layout_changes.py: {error}", file=sys.stderr)
        return 2

    mark = (previous or find_mark(repo, head)) if head else None
    changes = changes_since(repo, mark, head) if mark else []
    json.dump({"mark": mark, "through": head or None, "changes": changes}, sys.stdout, indent=2)
    sys.stdout.write("\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
