"""Report the `proposal` entries of this box that break the rules of its readme.

    codescout box <address> check

Runs after the core check. Reads every `proposal` entry and prints one line per finding,
`<key>: <what is wrong>`:
  - a `proposal` that lacks one of `project`, `finding`, `source`, `target`, `decision`, `outcome`;
  - a `proposal` whose `target` starts with none of `mv:`, `new:`, `summary:`, `archive`, `no-box`.
Entries of other kinds are not read. The fields are read from the YAML frontmatter of the entry file.
Exit 0 when nothing is found, 1 when there are findings, 2 on `NOT DONE — <reason>` (the box cannot be read).
The verb writes nothing.
"""
import os
import re
import sys

import codescout

REFUSAL = "NOT DONE — "
REQUIRED = ("project", "finding", "source", "target", "decision", "outcome")
TARGET_PREFIXES = ("mv:", "new:", "summary:", "archive", "no-box")
FRONTMATTER = re.compile(r"\A---[ \t]*\r?\n(.*?)\r?\n---[ \t]*(?:\r?\n|\Z)", re.DOTALL)


def field_of(frontmatter, name):
    """The value of the flat frontmatter field `name`, without its quotes; "" when absent or empty."""
    found = re.search(rf"^{re.escape(name)}:[ \t]*(.*?)[ \t]*$", frontmatter, re.MULTILINE)
    if not found:
        return ""
    value = found.group(1)
    if len(value) >= 2 and value[0] == value[-1] == "'":
        return value[1:-1].replace("''", "'")
    if len(value) >= 2 and value[0] == value[-1] == '"':
        return value[1:-1]
    return value


def findings_of(entry, text):
    """The findings for one `proposal` entry whose file text is `text`."""
    key = entry["key"]
    head = FRONTMATTER.match(text)
    frontmatter = head.group(1) if head else ""
    out = []
    for name in REQUIRED:
        if not field_of(frontmatter, name):
            out.append(f"{key}: missing field {name}")
    target = field_of(frontmatter, "target")
    if target and not target.startswith(TARGET_PREFIXES):
        out.append(f"{key}: target `{target}` starts with none of {', '.join(TARGET_PREFIXES)}")
    return out


def main(argv=None):
    args = sys.argv[1:] if argv is None else argv
    if args:
        print(f"{REFUSAL}check takes no arguments, and `{args[0]}` was given")
        return 2
    box = codescout.box.key()
    root = os.environ.get("CODESCOUT_PROJECT", ".")
    where = ["--project", root] if os.environ.get("CODESCOUT_PROJECT") else []
    try:
        answer = codescout.run("box", *where, box, "list", "--json")
    except codescout.CodescoutError as e:
        print(f"{REFUSAL}codescout failed: {e}")
        return 2
    entries = answer.get("entries") if isinstance(answer, dict) else None
    if not isinstance(entries, list):
        print(f"{REFUSAL}`codescout box {box} list --json` returned no `entries` list")
        return 2
    found = []
    for entry in entries:
        if entry.get("kind") != "proposal":
            continue
        try:
            with open(os.path.join(root, entry["path"]), encoding="utf-8") as f:
                text = f.read()
        except OSError as e:
            print(f"{REFUSAL}cannot read {entry.get('path')}: {e}")
            return 2
        found.extend(findings_of(entry, text))
    print("\n".join(found))
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
