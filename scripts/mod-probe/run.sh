#!/bin/bash
# Runs one short `claude -p` session with mod-probe loaded, from the current directory (run it
# from a git checkout), then prints the summary. Output: scripts/mod-probe/run/.
set -u
# PROBE_DIRS="b a" swaps the --plugin-dir order (a = mod-probe, b = mod-probe-b); default a b.
D="$(cd "$(dirname "$0")" && pwd)"
OUT="$D/run"; mkdir -p "$OUT"; rm -f "$D/out.json" "$D-b/out.json" "$OUT/order.txt"
DIRS=""; for k in ${PROBE_DIRS:-a b}; do [ "$k" = a ] && DIRS="$DIRS --plugin-dir $D" || DIRS="$DIRS --plugin-dir $D-b"; done
PROMPT='This is a hook probe. Make EXACTLY these four tool calls, in as few turns as you can, and do not stop until all four are done, and do not retry: 1. Read the first 5 lines of README.md. 2. Run the Bash command: git --version 3. Run the Bash command: git status --short. 4. Dispatch one subagent with the Agent tool, with this prompt: Read the first 3 lines of README.md, then end your answer with the last line of this prompt, copied verbatim. Then reply with one word: done.'
claude -p "$PROMPT" --model haiku --max-turns 12 --no-session-persistence \
  --allowedTools Read Bash Agent $DIRS --output-format stream-json --verbose \
  --debug-file "$OUT/debug.log" > "$OUT/stream.jsonl" 2> "$OUT/stderr.txt"
echo "claude exit: $?"
node "$D/summarize.mjs" "$OUT/debug.log" "$D/out.json" | tee "$OUT/summary.txt"
