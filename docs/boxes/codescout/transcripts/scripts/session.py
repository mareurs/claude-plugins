"""What did one session say and do, in order?

    session.py <start of the session id> [<another id> ...] [--since 2026-12-28T10:00] [--until 2026-12-28T11:00]

Prints the conversation of the whole session, in any project: `human` is a prompt that a person typed, `prompt` one
that the harness sent or a command of the interface, `said` is text of the agent. The tool calls between two texts are
one line with their counts; --calls lists them, --results adds what they answered. The id of a subagent
(`agent-...`) prints its conversation; the last line names the subagents of a session. To find a text, use `grep`.
"""
import argparse
import sys
from collections import Counter
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import tx  # noqa: E402


def collapsed(calls, failed):
    """One line for the calls between two texts."""
    names = ", ".join(f"{name} {count}" for name, count in Counter(call.name for call in calls).most_common())
    bad = sum(call.id in failed for call in calls)
    return f"({len(calls)} call{'' if len(calls) == 1 else 's'}: {names}{f'; {bad} failed' if bad else ''})"


def rows(events, args):
    """(time, agent, text) of each line to print."""
    failed = {event.id: event for event in events if event.kind == "result" and event.failure}
    waiting = []
    for event in events:
        if event.kind == "result" and not args.results:
            continue
        if event.kind == "call" and not (args.calls or args.results):
            waiting.append(event)
            continue
        if waiting:
            yield waiting[0].time, waiting[0].agent, collapsed(waiting, failed)
            waiting = []
        text = tx.short(event.text, args.chars if event.kind in ("human", "said") else args.chars and min(args.chars, 160))
        if event.kind == "call":
            bad = failed.get(event.id)
            text = f"{event.name} {text}" + (f" -> {bad.failure}: {tx.short(bad.text)}" if bad and not args.results else "")
        elif event.kind == "result":
            text = f"{event.name} {event.failure or 'ok'}: {text}"
        if text.strip():
            yield event.time, event.agent, f"{event.kind} {text}"
    if waiting:
        yield waiting[0].time, waiting[0].agent, collapsed(waiting, failed)


def show(args):
    print(tx.scope_line(args))
    events = [event for event in tx.events(**tx.filters(args)) if event.time]
    sessions = sorted({event.session for event in events})
    if len(sessions) > 1:
        print(f"NOT DONE — {args.session} is the start of {len(sessions)} sessions, give more of the id: {' '.join(sessions[:10])}")
        return 2
    if not events:
        print("0 events. Check the id: `cost --all-projects --since 30d` lists the sessions." if not (args.since or args.until)
              else "0 events. Read more without --since and --until.")
        return 0
    agents = Counter(event.agent for event in events if event.agent)
    if not (args.agents or args.session.startswith("agent-")):
        events = [event for event in events if not event.agent]
    lines = list(rows(sorted(events, key=lambda event: event.time), args))
    if args.last and len(lines) > args.last:
        print(f"({len(lines) - args.last} earlier lines: --last {len(lines)}, or a time in --since)")
        lines = lines[-args.last:]
    for time, agent, text in lines:
        print(f"{time:%Y-%m-%d %H:%M:%S} {f'[{agent}] ' if agent and args.agents else ''}{text}")
    if agents and not (args.agents or args.session.startswith("agent-")):
        names = " ".join(name for name, _ in agents.most_common(10))
        print(f"({len(agents)} subagents, read one by its id or all with --agents: {names}{' …' if len(agents) > 10 else ''})")
    return 0


def main(argv):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("ids", nargs="*", metavar="id", help="the start of a session id, or of the agent-... id of a subagent")
    parser.add_argument("--calls", action="store_true", help="list each tool call")
    parser.add_argument("--results", action="store_true", help="list each tool call and its result")
    parser.add_argument("--agents", action="store_true", help="add the subagents, each line with its id")
    parser.add_argument("--chars", type=int, default=600, help="characters of each text (default 600; 0 is all, with its lines)")
    parser.add_argument("--last", type=int, default=100, help="how many lines, counted from the end (default 100; 0 is all)")
    tx.add_filters(parser, since=None)
    args = parser.parse_args(argv)
    ids = args.ids or [args.session] * bool(args.session)
    if not ids:
        print("NOT DONE — name one session: `session <start of the session id>`; `cost` lists the ids")
        return 2
    worst = 0
    for args.session in ids:
        worst = max(worst, show(args))
    return worst


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
