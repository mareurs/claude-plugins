"""What happened in one session, in order: prompts, tool calls, failures?

    codescout box codescout/transcripts session <start of the session id>

`human` is a prompt that a person typed, `prompt` one that the harness sent or a command of the interface. Each text is cut at 160 characters.
"""
import argparse
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import tx  # noqa: E402


def short(text):
    return " ".join(text.split())[:160]


def main(argv):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("id", nargs="?", help="the start of a session id")
    tx.add_filters(parser)
    args = parser.parse_args(argv)
    args.session = args.id or args.session
    if not args.session:
        print("NOT DONE — name one session: `session <start of the session id>`; `cost` lists the ids")
        return 2
    where = tx.filters(args)
    events = []
    for prompt in tx.prompts(**where):
        events.append((prompt, f"{'human' if prompt.human else 'prompt'} {short(prompt.text)}"))
    for call in tx.tool_calls(**where):
        failed = f" -> {call.failure}: {short(call.result)}" if call.failure else ""
        events.append((call, f"call {call.name} {short(json.dumps(call.input, ensure_ascii=False))}{failed}"))
    sessions = sorted({event.session for event, _ in events})
    if len(sessions) > 1:
        print(f"NOT DONE — {args.session} is the start of {len(sessions)} sessions, give more of the id: {' '.join(sessions[:10])}")
        return 2
    print(tx.scope_line(args))
    if not events:
        print(f"0 events. {tx.WIDEN}")
        return 0
    for event, text in sorted(events, key=lambda pair: pair[0].time):
        agent = f"[{event.agent}] " if event.agent else ""
        print(f"{event.time:%Y-%m-%d %H:%M:%S} {agent}{text}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
