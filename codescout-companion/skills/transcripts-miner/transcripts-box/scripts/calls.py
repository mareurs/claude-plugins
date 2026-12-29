"""How often is a tool called, by whom, and with what input?

    calls.py [--tool run_command] [--input 'codescout box .* find'] [--by tool,agent]

Counts tool calls, each once. --tool and --input are regular expressions on the name and on the input (as JSON). The
last line has the totals and how many sessions made such a call, out of all sessions with a tool call when neither is
given. `errors` tells why calls fail.
"""
import argparse
import json
import re
import sys
from collections import Counter
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import tx  # noqa: E402
from grep import expression, literal  # noqa: E402


def main(argv):
    groups = {"tool": lambda call: call.name, **tx.GROUPS, "class": lambda call: call.failure or "ok",
              "type": lambda call: str(call.input.get("subagent_type") or call.input.get("skill") or "-")}
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--tool", type=expression, help="only tools whose name holds this expression")
    parser.add_argument("--input", type=expression, help="only calls whose input holds this expression")
    parser.add_argument("--top", type=int, default=30, help="most rows to print (default 30)")
    tx.add_groups(parser, groups, default=["tool"])
    tx.add_filters(parser)
    args = parser.parse_args(argv)
    print(tx.scope_line(args))
    plain = max((literal(p.pattern) or "" for p in (args.tool, args.input) if p), key=len, default="")
    counts, sessions, subagent = Counter(), set(), 0
    for call in tx.tool_calls(**tx.filters(args), contains=plain or None):
        if args.tool and not args.tool.search(call.name):
            continue
        if args.input and not args.input.search(json.dumps(call.input, ensure_ascii=False)):
            continue
        counts[tuple(groups[name](call) for name in args.by)] += 1
        sessions.add(call.session)
        subagent += call.agent is not None
    if not counts:
        print(f"0 calls. {tx.WIDEN}")
        return 0
    tx.print_counts(counts, args.top)
    print(f"total: {sum(counts.values())} calls in {len(sessions)} sessions, {subagent} of them by subagents")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
