"""How many tokens did each session use, per model?

Tokens, not money: prices change. A subagent counts for the session that started it. The numbers are a lower
bound: a transcript does not hold every request (measured on 74 sessions: about 96% of the output tokens and 94%
of the cache reads, but only about 1% of the uncached input, so do not use the `input` column alone).
"""
import argparse
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import tx  # noqa: E402

KINDS = {"input": "input_tokens", "cache_write": "cache_creation_input_tokens",
         "cache_read": "cache_read_input_tokens", "output": "output_tokens"}


def main(argv):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--top", type=int, default=30, help="most rows to print (default 30); the total counts all")
    tx.add_filters(parser)
    args = parser.parse_args(argv)
    print(tx.scope_line(args))
    used, total = defaultdict(Counter), Counter()
    for message in tx.messages(**tx.filters(args)):
        tokens = {kind: message.usage.get(field) or 0 for kind, field in KINDS.items()}
        used[message.session, message.model].update(tokens)
        total.update(tokens)
    if not used:
        print(f"0 messages. {tx.widen(args)}")
        return 0
    print("session model " + " ".join(KINDS))
    ranked = sorted(used.items(), key=lambda item: -item[1]["output"])
    for (session, model), tokens in ranked[:args.top]:
        print(session, model, *(tokens[kind] for kind in KINDS))
    if len(ranked) > args.top:
        print(f"({len(ranked) - args.top} more rows: --top {len(ranked)})")
    print("total -", *(total[kind] for kind in KINDS))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
