"""Which tool calls fail most, and with what message?

Rows: `<count> <tool> <class> <first line of the message>`, digits written as N. The last line has one total
per class. `exit` (a command that ended with a code other than 0) is often a normal answer, such as a `grep`
with no match, so the classes are never added up.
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


def message(call):
    """The line that says what went wrong."""
    text = call.result.lstrip()
    if text.startswith("{"):
        try:  # raw_decode: more text can follow the JSON answer
            answer, _ = json.JSONDecoder().raw_decode(text)
        except ValueError:
            answer = {}
        refusal = answer.get("stdout") if call.failure == "refused" else None
        said = answer.get("error") or refusal or answer.get("stderr")
        if said:
            text = str(said)
        elif answer.get("exit_code"):
            text = f"exit code {answer['exit_code']}"
    filled = [line.strip() for line in text.splitlines() if line.strip()] or [""]
    line = filled[-1] if filled[0].startswith("Traceback") else filled[0]
    return re.sub(r"\d+", "N", line)[:100]


def main(argv):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--top", type=int, default=30, help="most rows to print (default 30)")
    tx.add_filters(parser)
    args = parser.parse_args(argv)
    print(tx.scope_line(args))
    rows, classes = Counter(), Counter()
    for call in tx.tool_calls(**tx.filters(args)):
        if call.failure:
            rows[call.name, call.failure, message(call)] += 1
            classes[call.failure] += 1
    if not rows:
        print(f"0 failed calls. {tx.WIDEN}")
        return 0
    for (name, failure, text), count in rows.most_common(args.top):
        print(f"{count} {name} {failure} {text}")
    if len(rows) > args.top:
        print(f"({len(rows) - args.top} more rows: --top {len(rows)})")
    print("total: " + ", ".join(f"{classes[c]} {c}" for c in ("tool_error", "refused", "timeout", "exit") if classes[c]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
