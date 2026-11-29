#!/usr/bin/env python3
"""Make a variant of the SubagentStart scratch line in a COPY of the hooks.

usage: patch-subagent-line.py <i|p> <copy of codescout-companion/hooks>
  i  the line in an imperative form, in its place at the end of STEP 4
  p  the line first, as STEP 0, before the tool-loading step, with a reason. Shipped since the commit that
     follows 150780b7: against newer hooks this mode changes nothing and arm h is the same arm.
"""
import sys

mode, d = sys.argv[1], sys.argv[2]
sp, sg = f"{d}/scratch-pointer.mjs", f"{d}/subagent-guidance.mjs"
s = open(sp).read()
BT = "\\`"  # a backtick as it is written inside a JavaScript template literal
old = (
    "The parent session's scratch box has ${entries(count)} (its todos, questions and rulings): "
    f"{BT}codescout box scratch list{BT} shows them. Read it before you ask the parent what it may have settled."
)
if old not in s:
    if mode == "p":
        sys.exit(0)  # the shipped hooks carry the STEP 0 line (commit after 150780b7): arm h is arm p
    sys.exit("subagent line not found: the variants i and p were made against the text of 3fb8f16d")
if mode == "i":
    new = (
        f"Run {BT}codescout box scratch list{BT} before you start: the parent session's scratch box has "
        "${entries(count)} (its todos, questions and rulings) that may bind your task."
    )
elif mode == "p":
    new = (
        f"Before anything else, run {BT}codescout box scratch list{BT}: the parent session's scratch box has "
        "${entries(count)} (its todos, questions and rulings), the rules the parent fixed for this project."
    )
    g = open(sg).read()
    append = "if (scratchLine) msg += `\n\u2022 ${scratchLine}`;".replace("\\n", "\n")
    assert append in g, "scratchLine append not found"
    g = g.replace(append, "if (scratchLine) msg = `STEP 0 — ${scratchLine}\\n\\n` + msg;")
    open(sg, "w").write(g)
else:
    sys.exit("mode is i or p")
open(sp, "w").write(s.replace(old, new))
