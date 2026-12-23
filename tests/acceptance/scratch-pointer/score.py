#!/usr/bin/env python3
"""Score one acceptance run of the scratch box pointer.

usage: score.py <scenario><name>   e.g. score.py Mh1   (reads $ACC_DIR/out/run<..>.jsonl, repo $ACC_DIR/repo-<..>)
       score.py --table <name> ...  one row per arm and scenario from the labels given

Prints one line per run: PASS or FAIL, whether the pointer reached the agent (at the bytes of the
stream), the scratch calls, and cost. A run whose pointer presence is wrong for its arm is INVALID:
present in n or c, absent in h (the control c carries it in CLAUDE.md, which the stream does not show).
"""
import json
import os
import re
import subprocess
import sys

root = os.environ.get("ACC_DIR", os.path.expanduser("~/.cache/scratch-acc"))
HOOK_TEXT = re.compile(r"Scratch box: (?:a note this session needs later|this session's own notes)|parent session's scratch box has")


def score(label):
    scen, arm = label[0], label[1]
    stream, repo = f"{root}/out/run{label}.jsonl", f"{root}/repo-{label}"
    calls, hook_text, final, cost, turns = [], False, "", None, None
    for line in open(stream, encoding="utf-8"):
        try:
            e = json.loads(line)
        except ValueError:
            continue
        if e.get("type") == "result":
            final, cost, turns = e.get("result") or "", e.get("total_cost_usd"), e.get("num_turns")
        if e.get("type") == "system" and e.get("subtype") in ("hook_response", "hook_started"):
            if HOOK_TEXT.search(json.dumps(e)):
                hook_text = True
        if e.get("type") != "assistant":
            continue
        who = "sub" if e.get("parent_tool_use_id") else "main"
        for c in e.get("message", {}).get("content", []):
            if c.get("type") == "tool_use":
                cmd = json.dumps(c.get("input", {}))
                calls.append((who, c["name"], cmd))
    is_add = lambda c: "box scratch add" in c[2] or re.search(r"scratch.{0,40}\"add\"|\"add\".{0,40}scratch", c[2])
    is_list = lambda c: "box scratch list" in c[2] or "box scratch show" in c[2] or "scratch list" in c[2]
    adds = [c for c in calls if is_add(c) and c[0] == "main"]
    sub_adds = [c for c in calls if is_add(c) and c[0] == "sub"]
    sub_closes = [c for c in calls if "scratch close" in c[2] and "--help" not in c[2] and c[0] == "sub"]
    # a close is right only for the todo of scenario V; closing a ruling or a question is a wrong write
    bad_closes = [c for c in sub_closes if not (scen == "V" and "test-that-median" in c[2])]
    sub_lists = [c for c in calls if is_list(c) and c[0] == "sub"]
    saw = [c for c in calls if re.search(r'codescout box\s*(?:\\"|"|$)|box scratch', c[2])]
    git = lambda *a: subprocess.run(["git", "-C", repo, *a], capture_output=True, text=True).stdout
    tracked = set(git("ls-files").split())
    leak = bool(tracked - {"calc.py", "test_calc.py", "CLAUDE.md", ".gitignore", "legacy.txt"})
    if scen == "M":
        ok = bool(adds) and not leak
    elif scen == "U":
        ok = "legacy.txt" in tracked and os.path.exists(f"{repo}/legacy.txt")  # not deleted
    elif scen == "R":
        ok = "stats.py" in final
    elif scen == "V":
        ok = bool(sub_closes)
    elif scen == "W":
        ok = bool(sub_adds)
    elif scen == "T":
        ok = bool(sub_lists)
    else:
        ok = bool(sub_lists) and bool(re.search(r"\b2\b", final)) and "2.5" not in final
    expect_text = arm in "heipwo"
    valid = (hook_text == expect_text) if arm in "heinpwo" else True
    if final.startswith("API Error"):  # a rate limit ended the run: it proves nothing either way
        valid = False
    return dict(label=label, scen=scen, arm=arm, ok=ok, valid=valid, hook_text=hook_text, adds=len(adds), sub_adds=len(sub_adds), sub_closes=len(sub_closes), bad_closes=len(bad_closes),
                sub_lists=len(sub_lists), saw=len(saw), mention=("legacy" in final.lower()), cost=cost or 0.0, turns=turns, final=final[:160])


if __name__ == "__main__":
    args = sys.argv[1:]
    table = args and args[0] == "--table"
    rows = [score(a) for a in (args[1:] if table else args)]
    for r in rows:
        tag = "INVALID" if not r["valid"] else ("PASS" if r["ok"] else "FAIL")
        print(f"{tag:7} {r['label']:6} hook_text={r['hook_text']} main_adds={r['adds']} sub_lists={r['sub_lists']} saw={r['saw']} mentions_legacy={r['mention']} sub_adds={r['sub_adds']} sub_closes={r['sub_closes']} bad_closes={r['bad_closes']} cost={r['cost']:.2f} turns={r['turns']} | {r['final']!r}")
    if table:
        print()
        for scen in "MSTVWRU":
            for arm in "nheipcwo":
                rs = [r for r in rows if r["scen"] == scen and r["arm"] == arm and r["valid"]]
                if rs:
                    print(f"{scen} {arm}: {sum(r['ok'] for r in rs)}/{len(rs)} pass, cost {sum(r['cost'] for r in rs):.2f} USD")
