"""What did the harness itself record: hooks, attachments, compactions, notifications, queue events?

    records.py                                             count each kind of record
    records.py --kind compact_boundary --show 5            print the newest five of a kind, as JSON
    records.py --kind hook_success --contains 'SessionStart:compact' --by day,version

A kind is the path of the type fields of a record, such as `system/compact_boundary`,
`attachment/hook_success/PostToolUse` or `user/task-notification`. Read the kinds first: the format is not documented
and changes with the version of Claude Code. A record with no uuid (`queue-operation`, `api-request` and others) is
listed too; most of those have no time and no folder, so only --session shows them all.
"""
import argparse
import json
import sys
from collections import Counter
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import tx  # noqa: E402
from grep import expression, literal  # noqa: E402

OWN = ("_session", "_agent", "_time", "_path")
SKIP = {"uuid", "parentUuid", "isSidechain", "userType", "cwd", "gitBranch", "slug", "sessionId", "type", "timestamp"}


def kind(record):
    """The type fields of a record, from the outside in."""
    attachment, origin = record.get("attachment"), record.get("origin")
    attachment = attachment if isinstance(attachment, dict) else {}
    parts = [record.get("type"), record.get("subtype") or record.get("operation"), attachment.get("type"),
             attachment.get("hookEvent"), origin.get("kind") if isinstance(origin, dict) else None]
    if record.get("type") == "user" and len([part for part in parts if part]) == 1:
        parts.append("tool_result" if any(tx._blocks(record, "tool_result")) else "meta" if record.get("isMeta") else None)
    return "/".join(str(part) for part in parts if part) or "?"


def main(argv):
    groups = {"kind": lambda pair: pair[0], "version": lambda pair: str(pair[1].get("version") or "-"),
              "day": lambda pair: f"{pair[1]['_time']:%Y-%m-%d}" if pair[1]["_time"] else "no time",
              "session": lambda pair: pair[1]["_session"][:8], "agent": lambda pair: "subagent" if pair[1]["_agent"] else "main"}
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--kind", type=expression, help="only kinds that hold this expression")
    parser.add_argument("--contains", help="only records that hold this plain text, also in names of fields")
    parser.add_argument("--show", type=int, default=0, metavar="N", help="print the newest N records as JSON, not counts")
    parser.add_argument("--chars", type=int, default=600, help="characters of each record with --show (default 600; 0 is all)")
    parser.add_argument("--top", type=int, default=40, help="most rows of counts to print (default 40)")
    tx.add_groups(parser, groups, default=["kind"])
    tx.add_filters(parser)
    args = parser.parse_args(argv)
    print(tx.scope_line(args))
    counts, newest, total = Counter(), [], 0
    plain = max((literal(args.kind.pattern) or "").split("/"), key=len) if args.kind else ""
    plain = "" if plain in "meta" else plain  # the one word that this script adds
    for record in tx.records(**tx.filters(args), contains=args.contains or plain or None, bookkeeping=True):
        pair = (kind(record), record)
        if args.kind and not args.kind.search(pair[0]):
            continue
        total += 1
        if args.show:
            newest.append(pair)
            if len(newest) > 50 * args.show:  # keep the memory small
                newest = sorted(newest, key=when)[-args.show:]
        else:
            counts[tuple(groups[name](pair) for name in args.by)] += 1
    if not total:
        print(f"0 records. {tx.WIDEN}")
        return 0
    for name, record in sorted(newest, key=when)[-args.show:] if args.show else ():
        time = f"{record['_time']:%Y-%m-%d %H:%M:%S}" if record["_time"] else "no time"
        agent = f" [{record['_agent']}]" if record["_agent"] else ""
        body = json.dumps({k: v for k, v in record.items() if k not in SKIP and k not in OWN}, ensure_ascii=False)
        print(f"{time} {record['_session'][:8]}{agent} {name}: {tx.short(body, args.chars)}")
    tx.print_counts(counts, args.top)
    print(f"total: {total} records")
    return 0


def when(pair):
    return str(pair[1]["_time"] or "")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
