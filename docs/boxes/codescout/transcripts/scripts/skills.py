"""Which skills were loaded, by the Skill tool and by slash command?

Rows: `<count> <name> tool|slash`. A slash row can be a built-in command such as `clear`: a transcript does not
tell a skill from a command.
"""
import argparse
import re
import sys
from collections import Counter
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import tx  # noqa: E402

SLASH = re.compile(r"<command-name>/?([^<]+)</command-name>")


def main(argv):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--top", type=int, default=30, help="most rows to print (default 30)")
    tx.add_filters(parser)
    args = parser.parse_args(argv)
    print(tx.scope_line(args))
    where = tx.filters(args)
    loads = Counter((call.input.get("skill") or "?", "tool") for call in tx.tool_calls(**where, contains="Skill") if call.name == "Skill")
    for prompt in tx.prompts(**where, contains="<command-name>"):
        found = SLASH.search(prompt.text)
        if found:
            loads[found[1].strip(), "slash"] += 1
    if not loads:
        print(f"0 skill loads. {tx.widen(args)}")
        return 0
    ranked = sorted(loads.items(), key=lambda item: (-item[1], item[0]))
    for (name, how), count in ranked[:args.top]:
        print(count, name, how)
    if len(ranked) > args.top:
        print(f"({len(ranked) - args.top} more rows: --top {len(ranked)})")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
