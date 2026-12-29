"""Where does a text stand: who said it, in which session, and when?

    grep.py '<regular expression>' [--in human,said] [--by day,session]

Reads prompts (`human`, `prompt`), the agent's text (`said`), tool calls (`call`) and their results (`result`), each
counted once. Prints the newest matches, one line each, then the totals. With --by it prints counts and no text. This
session is left out, because it holds the text you search for; --session reads it. Plain words are fast; an expression
with groups or alternatives, and -i, take two to three times longer.
"""
import argparse
import os
import re
import sys
from collections import Counter
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import tx  # noqa: E402

KINDS = ("human", "prompt", "said", "call", "result")


def literal(pattern):
    """The longest plain text that each match must hold, or None when it cannot be told from the expression."""
    if re.search(r"[|()\[\]{}?*\\]", pattern):
        return None
    return max(re.split(r"[.^$+]", pattern), key=len) or None


def excerpt(text, match, around):
    before, after = text[max(0, match.start() - around):match.start()], text[match.end():match.end() + around]
    return " ".join(f"{'…' * (match.start() > around)}{before}{match[0]}{after}{'…' * (match.end() + around < len(text))}".split())


def expression(text):
    try:
        return re.compile(text)
    except re.error as error:
        raise argparse.ArgumentTypeError(f"not a regular expression: {error}") from None


def kinds(text):
    wrong = [kind for kind in text.split(",") if kind not in KINDS]
    if wrong:
        raise argparse.ArgumentTypeError(f"{wrong[0]!r} is not one of {', '.join(KINDS)}")
    return text.split(",")


def main(argv):
    groups = {**tx.GROUPS, "kind": lambda event: event.kind, "tool": lambda event: event.name or "-"}
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("pattern", type=expression, help="a regular expression, as in Python")
    parser.add_argument("-i", "--ignore-case", action="store_true")
    parser.add_argument("--in", dest="kinds", type=kinds, default=KINDS, help=f"only these, with a comma between them: {', '.join(KINDS)}")
    parser.add_argument("--chars", type=int, default=100, help="characters to show on each side of the match (default 100)")
    parser.add_argument("--top", type=int, default=30, help="most rows to print (default 30)")
    tx.add_groups(parser, groups)
    tx.add_filters(parser)
    args = parser.parse_args(argv)
    pattern = re.compile(args.pattern.pattern, re.I) if args.ignore_case else args.pattern
    own = "" if args.session else os.environ.get("CLAUDE_CODE_SESSION_ID", "")
    print(tx.scope_line(args) + (f", without this session ({own[:8]})" if own else ""))
    found = []
    where = tx.filters(args)
    for event in tx.events(**where, contains=None if args.ignore_case else literal(pattern.pattern)):
        if event.kind in args.kinds and not (own and event.session == own):
            match = pattern.search(event.text)
            if match:
                found.append((event, excerpt(event.text, match, args.chars)))
    if not found:
        print(f"0 matches. {tx.WIDEN}")
        return 0
    if args.by:
        tx.print_counts(Counter(tuple(groups[name](event) for name in args.by) for event, _ in found), args.top)
    else:
        found.sort(key=lambda pair: str(pair[0].time or ""), reverse=True)
        for event, text in found[:args.top]:
            who = event.kind + f" {event.name}" * bool(event.name) + f" [{event.agent}]" * bool(event.agent)
            print(f"{event.time:%Y-%m-%d %H:%M:%S} {event.session[:8]} {who}: {text}" if event.time else f"no time {event.session[:8]} {who}: {text}")
        if len(found) > args.top:
            print(f"({len(found) - args.top} older matches: --top {len(found)}, or count them with --by session)")
    by_kind = Counter(event.kind for event, _ in found)
    print(f"total: {len(found)} in {len({event.session for event, _ in found})} sessions: "
          + ", ".join(f"{by_kind[kind]} {kind}" for kind in KINDS if by_kind[kind]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
