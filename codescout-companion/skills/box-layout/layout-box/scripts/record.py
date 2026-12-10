"""File the decided rows of a box-layout plan as `proposal` entries of the `layout` collection.

Input is JSON lines on stdin, one object per plan row:
    {"finding": "homeless", "source": "docs/trackers/a.md", "target": "mv:quality/bugs",
     "decision": "approved", "outcome": "done", "reason": "the operator agreed"}
Keys `finding`, `source`, `target`, `decision` and `outcome` are required. `reason` is optional and
becomes the body (`No reason given.` when absent). `proposed_target` is required when `decision` is
`changed` (`target` is then the operator's, `proposed_target` the skill's) and is filed only when set.
Flag: `--project <name>` (default: the basename of the environment variable `CODESCOUT_PROJECT`).

Values: `finding` is one of FINDINGS, `decision` one of DECISIONS, `outcome` one of OUTCOMES. A
`target` and a `proposed_target` start with `mv:<box>/<collection>`, `new:<template> <box>/<collection>`,
`summary:<new first sentence>`, `archive` or `no-box`. A `source` is a path relative to the checkout:
a `source` that starts with `<CODESCOUT_PROJECT>/` is filed without that prefix, and any other
`source` that starts with `/` is refused.

The entry title is `<project>: <finding> <source>`. A live entry of the collection with the same
title (case, spacing and punctuation aside) is not filed again when that live entry was filed today
(its key starts with today's UTC date) or has no readable date: the verb prints
`skipped <title>: a live entry has this title`. A live entry of an earlier day does not block a row:
a row decided again later is filed again. The same title twice in one input is filed once.
A JSON `null` in `reason` or `proposed_target` counts as absent.

Output, one line per row: `filed <key>` or the `skipped` line.

A refusal prints `NOT DONE — <reason>` and exits 2. Every row is checked before the first write, so a
bad row, an input with no row or a line that is not a JSON object files nothing. An entry is created
only through `codescout.doc.create`, the one write door.
"""
import argparse
import datetime
import json
import os
import re
import sys

import codescout

COLLECTION = "layout"
ENTRY_KIND = "proposal"
FINDINGS = [
    "layout-note", "homeless", "unused", "misused", "redundant", "candidate", "no-box", "other",
]
DECISIONS = ["approved", "changed", "rejected", "deferred"]
OUTCOMES = ["done", "refused", "none"]
TARGET_PREFIXES = ["mv:", "new:", "summary:", "archive", "no-box"]
REQUIRED = ["finding", "source", "target", "decision", "outcome"]
OPTIONAL = ["reason", "proposed_target"]
NO_REASON = "No reason given."
NOT_ENTRIES = {"readme.md"}
REFUSAL = "NOT DONE — "


class Refusal(Exception):
    """A reason the verb files nothing; `main` prints it after `NOT DONE — `."""


class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise Refusal(message)


def normalise(title):
    """Lowercase, punctuation removed, whitespace collapsed."""
    return " ".join(re.sub(r"[^\w\s]", "", title.lower()).split())


def title_of(project, row):
    """The entry title: `<project>: <finding> <source>`."""
    return f"{project}: {row['finding']} {row['source']}"


def project_of(args):
    if args.project:
        return args.project
    root = os.environ.get("CODESCOUT_PROJECT", "").rstrip("/")
    name = os.path.basename(root)
    if not name:
        raise Refusal("no project name: pass --project <name> or set CODESCOUT_PROJECT")
    return name


def check_value(n, row, key, allowed):
    if row[key] not in allowed:
        raise Refusal(f"row {n}: {key} `{row[key]}` is not one of {', '.join(allowed)}")


def check_target(n, key, value):
    if not any(value.startswith(p) for p in TARGET_PREFIXES):
        raise Refusal(
            f"row {n}: {key} `{value}` must start with one of {', '.join(TARGET_PREFIXES)}"
        )


def check_row(n, raw, root):
    """The row as the verb files it, or a Refusal that names row `n`."""
    if not isinstance(raw, dict):
        raise Refusal(f"row {n}: a JSON object is expected, got {type(raw).__name__}")
    unknown = sorted(set(raw) - set(REQUIRED) - set(OPTIONAL))
    if unknown:
        raise Refusal(
            f"row {n}: unknown key {', '.join(unknown)}; the keys are "
            f"{', '.join(REQUIRED + OPTIONAL)}"
        )
    for key in REQUIRED:
        if not isinstance(raw.get(key), str) or not raw[key].strip():
            raise Refusal(f"row {n}: `{key}` is missing or not a non-empty string")
    # A JSON null in an optional field means the field is absent.
    raw = {k: v for k, v in raw.items() if v is not None or k not in OPTIONAL}
    for key in OPTIONAL:
        if key in raw and not isinstance(raw[key], str):
            raise Refusal(f"row {n}: `{key}` must be a string")
    row = {k: raw[k].strip() for k in REQUIRED}
    check_value(n, row, "finding", FINDINGS)
    check_value(n, row, "decision", DECISIONS)
    check_value(n, row, "outcome", OUTCOMES)
    check_target(n, "target", row["target"])
    proposed = (raw.get("proposed_target") or "").strip()
    if row["decision"] == "changed" and not proposed:
        raise Refusal(f"row {n}: decision `changed` needs `proposed_target`, the skill's own target")
    if proposed:
        check_target(n, "proposed_target", proposed)
        row["proposed_target"] = proposed
    source = row["source"]
    if root and source.startswith(root + "/"):
        source = source[len(root) + 1 :]
    if source.startswith("/"):
        raise Refusal(f"row {n}: source `{source}` is an absolute path; give it relative to the checkout")
    row["source"] = source
    row["reason"] = (raw.get("reason") or "").strip() or NO_REASON
    return row


def read_rows(text, root):
    rows = []
    for n, line in enumerate(text.splitlines(), start=1):
        if not line.strip():
            continue
        try:
            raw = json.loads(line)
        except ValueError as e:
            raise Refusal(f"line {n} is not JSON: {e}")
        rows.append(check_row(n, raw, root))
    if not rows:
        raise Refusal("stdin holds no row: send one JSON object per line")
    return rows


def entry_name(row):
    path = row.get("rel_path") or row.get("abs_path") or ""
    return os.path.basename(path) if isinstance(path, str) else ""


def today():
    """Today's date in UTC, ISO: codescout dates a key by the UTC date."""
    return datetime.datetime.now(datetime.timezone.utc).date().isoformat()


DATE_PREFIX = re.compile(r"\d{4}-\d{2}-\d{2}")


def filed_on(row):
    """The ISO date at the start of the entry's key (`key_style: dated`), read from the row's `key`,
    else from the basename of its `rel_path`; None when it has none."""
    key = row.get("key")
    if not isinstance(key, str) or not key:
        key = entry_name(row)
    match = DATE_PREFIX.match(key)
    return match.group(0) if match else None


def live_entries():
    """Entries of this collection that are not archived: `find` hides archived rows by default."""
    prefix = codescout.box.dir().rstrip("/") + "/"
    rows = codescout.doc.find_iter(filter={"rel_path": {"contains": prefix}})
    return [r for r in rows if entry_name(r) not in NOT_ENTRIES]


def file_rows(argv):
    parser = Parser(prog="record", add_help=False)
    parser.add_argument("--project")
    args = parser.parse_args(argv)
    project = project_of(args)
    root = os.environ.get("CODESCOUT_PROJECT", "").rstrip("/")
    rows = read_rows(sys.stdin.read(), root)

    # Only an entry filed today blocks a row: an older live entry (still `open`) does not, so a row
    # decided again on a later day is a new signal. A live entry with no readable date also blocks.
    day = today()
    seen = {
        normalise(str(r.get("title", "")))
        for r in live_entries()
        if filed_on(r) in (day, None)
    }
    for row in rows:
        title = title_of(project, row)
        if normalise(title) in seen:
            print(f"skipped {title}: a live entry has this title")
            continue
        extra = {
            "project": project,
            "finding": row["finding"],
            "source": row["source"],
            "target": row["target"],
            "decision": row["decision"],
            "outcome": row["outcome"],
        }
        if "proposed_target" in row:
            extra["proposed_target"] = row["proposed_target"]
        result = codescout.doc.create(
            collection=COLLECTION, kind=ENTRY_KIND, title=title, extra=extra, body=row["reason"]
        )
        key = result.get("key") if isinstance(result, dict) else None
        if not key:
            raise Refusal(f"the entry `{title}` was created but the answer names no key: {result!r}")
        seen.add(normalise(title))
        print(f"filed {key}")


def main(argv=None):
    try:
        file_rows(sys.argv[1:] if argv is None else argv)
    except Refusal as e:
        print(f"{REFUSAL}{e}")
        return 2
    except codescout.CodescoutError as e:
        print(f"{REFUSAL}codescout failed: {e}")
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
