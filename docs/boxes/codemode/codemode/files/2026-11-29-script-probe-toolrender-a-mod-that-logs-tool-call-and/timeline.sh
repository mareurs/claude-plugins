#!/bin/sh
# Timeline of the nested (repl_*) ToolUse renders the probe wrote. Run after a batch of calls.
# Fields: ms since first event, event, tool, id, running/output/onScreen, or the tree the hook below returned.
jq -s -r 'sort_by(.t) | (.[0].t) as $t0 | .[] | select((.id//"")|startswith("repl_")) |
 "\(.t-$t0) \(.ev[0:6]) \(.tool|sub("mcp__codescout__";"")) \(.id[5:11]) " +
 (if .ev=="tool.call" then ""
  elif .ev=="render.ToolUse" then (if .running then "run" else "done" end)+"/"+.out+"/"+(.onScreen|tostring)
  else "TREE len="+(.len|tostring)+" card="+(.card|tostring)+" out="+(.outShape[0:60]) end)' \
 "${CLAUDE_CONFIG_DIR:-$HOME/.claude}"/probe-out/*.json
