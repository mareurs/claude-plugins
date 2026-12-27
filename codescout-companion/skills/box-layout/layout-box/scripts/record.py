"""File the decided rows of a box-layout plan as `proposal` entries of the `layout` collection.

Input is JSON lines on stdin, one object per plan row:
    {"finding": "homeless", "source": "docs/trackers/a.md", "target": "mv:quality/bugs",
     "decision": "approved", "outcome": "done", "reason": "the operator agreed"}
Keys `finding`, `source`, `target`, `decision` and `outcome` are required. `reason` is optional and
becomes the body (`No reason given.` when absent). `proposed_target` is required when `decision` is
`changed` (`target` is then the operator's, `proposed_target` the skill's) and is filed only when set.
The verb takes no flag. The `project` is the folder name of the main checkout of `CODESCOUT_PROJECT`, so a
linked worktree files under the repository's name (the basename of `CODESCOUT_PROJECT` when git cannot say).
Run it as `codescout box codescout/layout record`: the binary sets `CODESCOUT_PROJECT`.

Values: `finding` is one of layout-note, homeless, unused, misused, redundant, candidate, no-box, unplanned, empty-box, no-rule,
other;
`decision` one of approved, changed, rejected, deferred; `outcome` one of done, refused, none. A
`target` and a `proposed_target` are `<box>/<collection>` (an existing collection; lowercase words, digits and
hyphens, one slash) or start with `mv:<box>/<collection>`, `new:<template> <box>/<collection>`,
`summary:<new first sentence>`, `archive` or `no-box`. A `source` is a path relative to the checkout:
a `source` that starts with `<CODESCOUT_PROJECT>/` is filed without that prefix, and any other
`source` that starts with `/` is refused.

Ordinary titles are `<project>: <finding> <source>`. A matching title blocks a repeat when its
entry was filed today (UTC) or its date is unreadable, including entries since closed `mined`. An
entry closed `dropped` (a reopen) does not block: the new row takes its key with the next free
suffix, `-2`, `-3`, ….
An unplanned row takes `change_sha`, a full Git commit ID. Its title identifies the event by
commit, source and target, and a retry skips the existing event regardless of filing date.
The previous row format is accepted when `reason` starts with the full commit ID.
A JSON null in an optional field counts as absent.

Output, one line per row: `filed <key>` or the `skipped` line.

A refusal prints `NOT DONE — <reason>` and exits 2. Every row is checked before the first write, so a
bad row, an input with no row or a line that is not a JSON object files nothing. An entry is created
only through `codescout.doc.create`, the one write door.
"""
import datetime
import hashlib
import json
import os
import re
import sys

import codescout

ENTRY_KIND = "proposal"
FINDINGS = [
    "layout-note", "homeless", "unused", "misused", "redundant", "candidate", "no-box", "unplanned", "empty-box", "no-rule",
    "other",
]
DECISIONS = ["approved", "changed", "rejected", "deferred"]
OUTCOMES = ["done", "refused", "none"]
TARGET_PREFIXES = ["mv:", "new:", "summary:", "archive", "no-box"]
COLLECTION_ADDRESS = re.compile(r"[a-z0-9][a-z0-9-]*/[a-z0-9][a-z0-9-]*")
TARGET_FORMS = ["<box>/<collection>"] + TARGET_PREFIXES
REQUIRED = ["finding", "source", "target", "decision", "outcome"]
OPTIONAL = ["reason", "proposed_target", "change_sha"]
COMMIT_ID = r"[0-9a-f]{40}(?:[0-9a-f]{24})?"
NO_REASON = "No reason given."
DROPPED = "dropped"
NOT_ENTRIES = {"readme.md"}
REFUSAL = "NOT DONE — "


class Refusal(Exception):
    """A reason the verb files nothing; `main` prints it after `NOT DONE — `."""


def normalise(title):
    """Case folded, whitespace collapsed: the verb builds its titles itself, so no other difference counts."""
    return " ".join(title.casefold().split())


def title_of(project, row):
    """Lead unplanned titles with the event ID so a shortened dated key stays unique."""
    if sha := row.get("change_sha"):
        event = json.dumps([sha, row["source"], row["target"]], ensure_ascii=False)
        event_id = hashlib.sha256(event.encode("utf-8")).hexdigest()[:24]
        return f"unplanned {event_id} {project}: {row['source']}"
    return f"{project}: {row['finding']} {row['source']}"


def main_checkout_name(root):
    """The folder name of the main checkout for the checkout root `root`; None if unreadable.

    A linked worktree has its own folder name, but the repository is named by its main checkout:
    the common git directory is `<main checkout>/.git`. Read from the files git writes (`.git`,
    `<gitdir>/commondir`), without running git; a relative path is relative to the file's folder.
    """
    if not root:
        return None
    dot_git = os.path.join(root, ".git")
    try:
        if os.path.isdir(dot_git):
            return os.path.basename(os.path.abspath(root)) or None
        with open(dot_git, encoding="utf-8") as f:
            first = f.readline().strip()
        if not first.startswith("gitdir:"):
            return None
        gitdir = os.path.join(root, first[len("gitdir:"):].strip())
        with open(os.path.join(gitdir, "commondir"), encoding="utf-8") as f:
            common = f.readline().strip()
    except (OSError, UnicodeDecodeError):
        return None
    common = os.path.normpath(os.path.join(gitdir, common))
    if os.path.basename(common) != ".git":
        return None
    return os.path.basename(os.path.dirname(common)) or None


def project_of():
    root = os.environ.get("CODESCOUT_PROJECT", "").rstrip("/")
    name = main_checkout_name(root) or os.path.basename(root)
    if not name:
        raise Refusal(
            "CODESCOUT_PROJECT is not set; run the verb through `codescout box codescout/layout record`"
        )
    return name


def check_value(n, row, key, allowed):
    if row[key] not in allowed:
        raise Refusal(f"row {n}: {key} `{row[key]}` is not one of {', '.join(allowed)}")


def check_target(n, key, value):
    if COLLECTION_ADDRESS.fullmatch(value) or any(value.startswith(p) for p in TARGET_PREFIXES):
        return
    raise Refusal(f"row {n}: {key} `{value}` must be {' or start with '.join([TARGET_FORMS[0], ', '.join(TARGET_PREFIXES)])}")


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
    sha = raw.get("change_sha")
    if sha is not None:
        if row["finding"] != "unplanned" or not re.fullmatch(COMMIT_ID, sha):
            raise Refusal(f"row {n}: `change_sha` needs a full Git commit ID on an unplanned row")
        row["change_sha"] = sha
    elif row["finding"] == "unplanned":
        # The previous format started the reason with the commit ID.
        match = re.match(rf"({COMMIT_ID})(?=\s|$)", row["reason"])
        if match:
            row["change_sha"] = match[1]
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


def key_of(row):
    """The entry's key, read from the row's `key`, else from the basename of its `rel_path`."""
    key = row.get("key")
    return key if isinstance(key, str) and key else entry_name(row).removesuffix(".md")


def next_key(dropped, taken):
    """The key for a row whose own dated key a dropped entry of today holds; None when none does.

    codescout refuses a second entry of one title and day (`path exists`) unless it is given a key."""
    if not dropped:
        return None
    base = min(dropped, key=len)
    n = 2
    while f"{base}-{n}" in taken:
        n += 1
    return f"{base}-{n}"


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
    if argv:
        raise Refusal(f"record takes no arguments, and `{argv[0]}` was given (it has no `--project` flag)")
    project = project_of()
    root = os.environ.get("CODESCOUT_PROJECT", "").rstrip("/")
    rows = read_rows(sys.stdin.read(), root)

    day = today()
    entries = live_entries()
    recorded = {normalise(str(entry.get("title", ""))) for entry in entries}
    same_day = {
        normalise(str(entry.get("title", "")))
        for entry in entries
        if filed_on(entry) in (day, None) and entry.get("status") != DROPPED
    }
    taken = {key_of(entry) for entry in entries}
    dropped = {}
    for entry in entries:
        if filed_on(entry) == day and entry.get("status") == DROPPED:
            dropped.setdefault(normalise(str(entry.get("title", ""))), []).append(key_of(entry))
    for row in rows:
        title = title_of(project, row)
        sha = row.get("change_sha")
        seen = recorded if sha else same_day
        if normalise(title) in seen:
            reason = "this layout change is already recorded" if sha else "a matching title already exists"
            print(f"skipped {title}: {reason}")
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
        if key := next_key(dropped.get(normalise(title)), taken):
            extra["fixed_stem"] = key  # codescout reads it as the new entry's key, not as a field
        body = f"Layout commit: {sha}\n\n{row['reason']}" if sha else row["reason"]
        result = codescout.doc.create(
            collection=codescout.box.key(), kind=ENTRY_KIND, title=title, extra=extra, body=body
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
