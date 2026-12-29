"""Which tool calls fail most, with what message, and out of how many calls?

Rows: `<count> <tool> <class> <first line of the message>`, digits written as N. An exit with no message shows its
code and the program of the last command, the likely source of the code. The `calls` line gives all the calls of
each tool that failed; the last line has one total per class. `exit` (a command that ended with a code other than 0)
is often a normal answer, such as a `grep` with no match, so it is never added to the other classes.
"""
import argparse
import json
import re
import shlex
import sys
from collections import Counter
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import tx  # noqa: E402


KEYWORDS = {"do", "then", "else", "{", "!", "time"}  # a command can follow them
NO_COMMAND = {"cd", "echo", "for", "if", "while", "done", "fi", "esac", "}"}


def program(command):
    """The program of the last command in a shell text, or "" when it cannot be told."""
    if not isinstance(command, str):
        return ""
    text = re.sub(r"<<-?\s*(['\"]?)(\w+)\1([^\n]*)\n.*?^\t*\2[ \t]*$", r"\3", command, flags=re.S | re.M)
    text = re.sub(r"^\s*#.*$", "", text, flags=re.M)
    text = re.sub(r"\d*>&\d+|&>>?", " ", text)  # their `&` ends no command
    words = shlex.shlex(text, posix=True, punctuation_chars=";|&\n")
    words.whitespace, words.whitespace_split, words.commenters = " \t\r", True, ""
    commands = [[]]
    try:
        for word in words:
            if set(word) <= set(";|&\n"):
                commands.append([])
            else:
                commands[-1].append(word)
    except ValueError:  # a quote that does not close
        return ""
    for parts in reversed(commands):
        while parts and (parts[0] in KEYWORDS or re.match(r"\w+=", parts[0])):
            parts = parts[1:]
        if parts and parts[0] not in NO_COMMAND and re.fullmatch(r"[\w./+-]+", parts[0]):
            return parts[0].rsplit("/", 1)[-1]
    return ""


def bare_exit(call, code):
    name = program(call.input.get("command"))
    return f"exit code {code}" + (f" ({name})" if name else "")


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
            return bare_exit(call, answer["exit_code"])
    native = re.match(r"Exit code (-?\d+)", text)
    if native and call.failure == "exit":
        return bare_exit(call, native[1])
    filled = [line.strip() for line in text.splitlines() if line.strip()] or [""]
    line = filled[-1] if filled[0].startswith("Traceback") else filled[0]
    return re.sub(r"\d+", "N", line)[:100]


def main(argv):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--top", type=int, default=30, help="most rows to print (default 30)")
    tx.add_filters(parser)
    args = parser.parse_args(argv)
    print(tx.scope_line(args))
    rows, classes, calls, failed, exits = Counter(), Counter(), Counter(), Counter(), Counter()
    for call in tx.tool_calls(**tx.filters(args)):
        calls[call.name] += 1
        if call.failure:
            (exits if call.failure == "exit" else failed)[call.name] += 1
            rows[call.name, call.failure, message(call)] += 1
            classes[call.failure] += 1
    if not rows:
        print(f"0 failed calls of {sum(calls.values())}. {tx.widen(args)}")
        return 0
    for (name, failure, text), count in rows.most_common(args.top):
        print(f"{count} {name} {failure} {text}")
    if len(rows) > args.top:
        print(f"({len(rows) - args.top} more rows: --top {len(rows)})")
    tools = sorted({*failed, *exits}, key=lambda name: (-failed[name], -exits[name], name))
    said = []
    for name in tools[:10]:
        parts = [f"{failed[name]} failed"] * bool(failed[name]) + [f"{exits[name]} exit"] * bool(exits[name])
        said.append(f"{name} {calls[name]} ({', '.join(parts)})")
    more = f", and {len(tools) - 10} more tools" if len(tools) > 10 else ""
    print("calls: " + ", ".join(said) + more)
    print("total: " + ", ".join(f"{classes[c]} {c}" for c in ("tool_error", "refused", "timeout", "exit") if classes[c]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
