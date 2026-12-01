#!/usr/bin/env python3
"""bench: measure tools and arms on repeatable tasks (cost, turns, time, errors, correctness).

  bench.py prepare --out DIR [--tasks S1,E1]           build tasks.json: prompts per arm, truth from the checkout
  bench.py run     --out DIR --arms L1,L2 --models haiku,sonnet --n 4 [--jobs 8] [--tasks ..] [--config-dir P] [--budget SECS]
                                                       run the legacy arms with `claude -p` (resumes: skips finished cells)
  bench.py analyze --out DIR [--cm cm-map.json] [--scan]  sensors per run (sensors.jsonl) and summary.md; --scan finds the Code Mode runs by their descriptions
  bench.py errors  --out DIR [--top 12]                the tool errors of sensors.jsonl, grouped
  bench.py cm-snippet                                  print the REPL script that starts the Code Mode arm

Arms: d = Code Mode, default tools; g = Code Mode, no symbols tools (both start as subagents from a REPL
script: see cm-snippet); L2 = legacy, native calls to the codescout MCP server; L1 = legacy, native tools only.
Read the entry 'a-benchmark-kit-in-the-box' of this collection before you trust a number.
"""
import argparse, concurrent.futures, glob, json, os, re, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from benchlib import tasks as T, sensors as S, ftasks as FT  # noqa: E402

T.TASKS.extend(FT.TASKS)

SUF = "\n\nWork read-only: do not edit any file. Answer from what you measure, not from memory."
SUF_EDIT = "\n\nMake the change in the files of the repository directory named above, and only there. Check it with cargo test in that directory before you answer."
ARMS = ("L1", "L2", "d", "g")
MODELS = ("haiku", "sonnet")
PRE_CM = ('Use the codescout MCP server from REPL scripts (tools.mcp__codescout__symbols, grep, references, tree, read_file, run_command). '
          'The repository to inspect is %s: pass workspace: "%s" in every codescout call and use paths relative to it.\n\n' % (T.REPO, T.REPO))
NOSYM = "Do not use the symbols, symbol_at, references or call_graph tools: use grep, read_file, tree and run_command only.\n\n"
PRE_L2 = ('Use the codescout MCP tools directly (symbols, grep, references, tree, read_file, run_command). '
          'The repository to inspect is %s: pass workspace: "%s" in every codescout call and use paths relative to it.\n\n' % (T.REPO, T.REPO))
PRE_L1 = "The repository to inspect is %s; use absolute paths under it.\n\n" % T.REPO
PREFIX = {"d": PRE_CM, "g": PRE_CM + NOSYM, "L2": PRE_L2, "L1": PRE_L1}


def rev():
    return subprocess.run("git rev-parse --short HEAD", shell=True, cwd=T.REPO, capture_output=True, text=True).stdout.strip()


def work_dir(out, task, arm, model, i):
    return os.path.abspath(os.path.join(out, "work", "%s.%s.%s.%d" % (task, arm, model, i)))


def cmd_prepare(a):
    os.makedirs(a.out, exist_ok=True)
    ids = a.tasks.split(",") if a.tasks else None
    built, skipped = T.build(ids)
    def prompt(arm, pre, v):
        if v.get("fixture"):
            return pre.replace(T.REPO, "{WORK}") + v["prompt"] + (SUF_EDIT if v["mode"] == "edit" else SUF)
        return pre + v["prompt"] + SUF

    spec = {"repo": T.REPO, "rev": rev(), "made": time.strftime("%Y-%m-%d %H:%M"), "skipped": skipped,
            "tasks": {k: {"category": v["category"], "truth": sorted(v["truth"]), "params": v.get("params"), "fixture": bool(v.get("fixture")), "mode": v.get("mode")} for k, v in built.items()},
            "prompts": {arm: {k: prompt(arm, pre, v) for k, v in built.items()} for arm, pre in PREFIX.items()}}
    for k, v in built.items():  # one copy of the fixture crate for every run of a fixture task
        if v.get("fixture"):
            pr = os.path.join(a.out, "pristine", k)
            FT.make_pristine(pr, fixed=v["fixed"], planted=v["planted"], crate=v.get("crate", "ledger"))
            for arm in ARMS:
                for m in MODELS:
                    for i in range(1, a.nwork + 1):
                        FT.make_work(pr, work_dir(a.out, k, arm, m, i))
    with open(os.path.join(a.out, "tasks.json"), "w") as f:
        json.dump(spec, f, indent=1)
    print("tasks.json: %d tasks at %s%s" % (len(built), spec["rev"], "; skipped " + json.dumps(skipped) if skipped else ""))


DEADLINE = [None]


def run_one(a, spec, task, arm, model, i):
    if DEADLINE[0] and time.time() > DEADLINE[0]:
        return "later"
    raw = os.path.join(a.out, "raw", "%s.%s.%s.%d.json" % (task, arm, model, i))
    if os.path.exists(raw) and os.path.getsize(raw) > 0:
        return "skip"
    os.makedirs(os.path.dirname(raw), exist_ok=True)
    fx = spec["tasks"][task].get("fixture")
    wd = work_dir(a.out, task, arm, model, i) if fx else T.REPO
    prompt = spec["prompts"][arm][task].replace("{WORK}", wd)
    cmd = ["timeout", str(a.timeout), "claude", "-p", prompt, "--model", model, "--output-format", "json"]
    if arm == "L2":
        cfg = os.path.join(a.out, "cs-mcp.json")
        cmd += ["--mcp-config", cfg, "--allowedTools", "mcp__codescout__*", "Read"]
    else:
        cmd += ["--allowedTools", "Bash", "Read"]
    if fx and spec["tasks"][task]["mode"] == "edit":
        cmd += ["Edit", "Write"]
    env = {k: v for k, v in os.environ.items() if k != "CLAUDE_CONFIG_DIR"}
    if a.config_dir:
        env["CLAUDE_CONFIG_DIR"] = a.config_dir
    t = time.time()
    p = subprocess.run(cmd, cwd=wd, env=env, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    with open(raw, "w") as f:
        f.write(p.stdout)
    with open(raw + ".meta", "w") as f:
        json.dump({"secs": round(time.time() - t, 1), "rc": p.returncode, "stderr": p.stderr[-300:]}, f)
    return "ok" if p.returncode == 0 else "rc%d" % p.returncode


def cmd_run(a):
    spec = json.load(open(os.path.join(a.out, "tasks.json")))
    if "L2" in a.arms.split(","):
        cfgp = os.path.join(a.out, "cs-mcp.json")
        if not os.path.exists(cfgp):
            src = a.codescout_config or os.path.expanduser("~/.claude-codemode/.claude.json")
            srv = json.load(open(src))["mcpServers"]["codescout"]
            json.dump({"mcpServers": {"codescout": srv}}, open(cfgp, "w"))
    ids = a.tasks.split(",") if a.tasks else list(spec["tasks"])
    if a.budget:
        DEADLINE[0] = time.time() + a.budget
    cells = [(t, arm, m, i) for t in ids for arm in a.arms.split(",") for m in a.models.split(",") for i in range(1, a.n + 1)]
    with concurrent.futures.ThreadPoolExecutor(a.jobs) as ex:
        res = list(ex.map(lambda c: run_one(a, spec, *c), cells))
    print("cells %d: %s" % (len(cells), {r: res.count(r) for r in set(res)}))


def find_transcript(agent_id):
    for root in glob.glob(os.path.expanduser("~/.claude*/projects/*/*/subagents/agent-%s.jsonl" % agent_id)):
        return root
    return None


def mean(xs):
    xs = [x for x in xs if x is not None]
    return sum(xs) / len(xs) if xs else None


def fmt(x, k=0):
    return "-" if x is None else ("%.*f" % (k, x))


def cmd_analyze(a):
    spec = json.load(open(os.path.join(a.out, "tasks.json")))
    built = T.build(list(spec["tasks"]))[0]
    norms = {k: v["norm"] for k, v in built.items()}
    recs = []
    for p in sorted(glob.glob(os.path.join(a.out, "raw", "*.json"))):
        task, arm, model, i = os.path.basename(p)[:-5].split(".")
        meta = {}
        if os.path.exists(p + ".meta"):
            meta = json.load(open(p + ".meta"))
        try:
            r = S.read_run(p)
        except Exception as e:
            print("unreadable", p, e)
            continue
        r.update(task=task, arm=arm, family=model, i=int(i), harness="claude-p", secs=meta.get("secs"))
        recs.append(r)
    cms = json.load(open(a.cm)) if a.cm else []
    if a.scan:
        floor = os.path.getmtime(os.path.join(a.out, "tasks.json"))
        pat = re.compile(r"^bench (?:(\S+) )?(\w+) (d|g) ([hs])(\d+)$")
        have = {(m["task"], m["arm"], m["model"], m["i"]) for m in cms}
        for mp in glob.glob(os.path.expanduser("~/.claude*/projects/*/*/subagents/agent-*.meta.json")):
            if os.path.getmtime(mp) < floor:
                continue
            meta = json.load(open(mp))
            g = pat.match(meta.get("description", ""))
            if not g or (g.group(1) and g.group(1) != os.path.basename(a.out.rstrip("/"))):
                continue
            key = (g.group(2), g.group(3), "haiku" if g.group(4) == "h" else "sonnet", int(g.group(5)))
            if key in have or not meta.get("finished"):
                continue
            have.add(key)
            cms.append({"task": key[0], "arm": key[1], "model": key[2], "i": key[3], "id": os.path.basename(mp)[len("agent-"):-len(".meta.json")]})
    if cms:
        for m in cms:
            if not m.get("id"):
                continue
            tp = find_transcript(m["id"])
            if not tp:
                print("no transcript for", m["id"])
                continue
            r = S.read_run(tp)
            r.update(task=m["task"], arm=m["arm"], family=m["model"], i=m["i"], harness="subagent", secs=None)
            recs.append(r)
    for r in recs:
        if r["task"] in spec["tasks"] and spec["tasks"][r["task"]].get("fixture"):
            FT.score(r, built[r["task"]], work_dir(a.out, r["task"], r["arm"], r["family"], r["i"]), os.path.abspath(os.path.join(a.out, "pristine", r["task"])))
        elif r["task"] in spec["tasks"]:
            S.score(r, spec["tasks"][r["task"]]["truth"], norms[r["task"]])
    with open(os.path.join(a.out, "sensors.jsonl"), "w") as f:
        for r in recs:
            f.write(json.dumps(r) + "\n")
    groups = {}
    for r in recs:
        groups.setdefault((r["task"], r["arm"], r["family"]), []).append(r)
    cat = {k: v["category"] for k, v in spec["tasks"].items()}
    out = ["# bench summary", "", "repo %s at %s, tasks made %s; %d runs" % (spec["repo"], spec["rev"], spec["made"], len(recs)), "",
           "In = input tokens summed over requests (fresh + cache read + cache write); req = distinct requests; turns = reported turns (claude -p) ;",
           "tool = tool calls; nest = calls nested in REPL scripts; KB = tool result bytes; wall = seconds; wait = seconds spent in tools; err = tool errors;",
           "ok = answer set equals the truth, shown as strict/lenient (lenient: all truth lines present, extra lines only long prose); rec = mean recall.", "",
           "| task | cat | arm | model | n | ok s/l | rec | req | turns | in (mean, min-max) K | out | tool | nest | KB | wall | wait | err |", "|" + "---|" * 17]
    for (t, arm, fam), v in sorted(groups.items()):
        ins = [x["in"] for x in v]
        out.append("| %s | %s | %s | %s | %d | %s | %s | %s | %s | %s (%s-%s) | %s | %s | %s | %s | %s | %s | %d |" % (
            t, cat.get(t, "?"), arm, fam, len(v), "%d/%d" % (sum(1 for x in v if x.get("ok")), sum(1 for x in v if x.get("ok_lenient"))), fmt(mean([x.get("recall") for x in v]), 2),
            fmt(mean([x["requests"] for x in v]), 1), fmt(mean([x["turns"] for x in v]), 1),
            fmt(mean(ins) / 1000, 0), fmt(min(ins) / 1000), fmt(max(ins) / 1000), fmt(mean([x["out"] for x in v])),
            fmt(mean([x["tool_uses"] for x in v]), 1), fmt(mean([x["nested_calls"] for x in v]), 1),
            fmt(mean([x["result_bytes"] / 1000 for x in v]), 0), fmt(mean([x["wall_s"] for x in v]), 0),
            fmt(mean([x["tool_wait_s"] for x in v]), 0), sum(x["errors"] for x in v)))
    out.append("")
    byc = {}
    for r in recs:
        byc.setdefault((cat.get(r["task"], "?"), r["arm"], r["family"]), []).append(r)
    out += ["## By category (all tasks of the category pooled)", "", "| cat | arm | model | n | ok s/l | req | in K | out | wall s | KB | err |", "|" + "---|" * 11]
    for (c, arm, fam), v in sorted(byc.items()):
        out.append("| %s | %s | %s | %d | %s | %s | %s | %s | %s | %s | %d |" % (
            c, arm, fam, len(v), "%d/%d" % (sum(1 for x in v if x.get("ok")), sum(1 for x in v if x.get("ok_lenient"))), fmt(mean([x["requests"] for x in v]), 1), fmt(mean([x["in"] for x in v]) / 1000),
            fmt(mean([x["out"] for x in v])), fmt(mean([x["wall_s"] for x in v]), 0), fmt(mean([x["result_bytes"] / 1000 for x in v]), 0), sum(x["errors"] for x in v)))
    out.append("")
    wrong = [r for r in recs if not r.get("ok_lenient")]
    if wrong:
        out += ["## Runs that fail even the lenient score (a wrong or missing answer line)", ""]
        for r in wrong[:40]:
            out.append("- %s %s %s %d: missing %s; extra %s" % (r["task"], r["arm"], r["family"], r["i"], r["missing"][:3], r["extra"][:3]) + ("; diff lines %s" % r.get("diff_lines") if "diff_lines" in r else ""))
    with open(os.path.join(a.out, "summary.md"), "w") as f:
        f.write("\n".join(out) + "\n")
    print("\n".join(out))


def cmd_errors(a):
    """Group the tool errors of sensors.jsonl by their first words (digits blurred)."""
    from collections import Counter
    recs = [json.loads(l) for l in open(os.path.join(a.out, "sensors.jsonl"))]
    groups, per = {}, Counter()
    for r in recs:
        for s in r.get("error_samples", []):
            k = re.sub(r"\d+", "N", s[:100])
            groups.setdefault(k, []).append((r["task"], r["arm"], r["family"], s))
            per[(r["harness"], r["arm"], r["family"])] += 1
    print("errors kept per arm/model (up to 6 per run):", dict(per))
    for k, v in sorted(groups.items(), key=lambda kv: -len(kv[1]))[:a.top]:
        print("\n%d x %s\n    e.g. %s %s %s: %s" % (len(v), k, v[0][0], v[0][1], v[0][2], v[0][3][:200].replace("\n", " ")))


def cmd_snippet(a):
    print(open(os.path.join(HERE, "benchlib", "cm_launch.js")).read())


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("prepare"); p.add_argument("--out", required=True); p.add_argument("--tasks"); p.add_argument("--nwork", type=int, default=3, help="copies of the fixture crate per arm and model (the largest n of a fixture run)"); p.set_defaults(f=cmd_prepare)
    p = sp.add_parser("run"); p.add_argument("--out", required=True); p.add_argument("--arms", default="L1,L2"); p.add_argument("--models", default="haiku,sonnet")
    p.add_argument("--n", type=int, default=4); p.add_argument("--jobs", type=int, default=8); p.add_argument("--tasks"); p.add_argument("--timeout", type=int, default=600)
    p.add_argument("--config-dir"); p.add_argument("--codescout-config"); p.add_argument("--budget", type=int, help="start no new run after this many seconds; rerun to resume"); p.set_defaults(f=cmd_run)
    p = sp.add_parser("analyze"); p.add_argument("--out", required=True); p.add_argument("--cm"); p.add_argument("--scan", action="store_true", help="find the Code Mode runs of this directory from the subagent meta files (description 'bench [TAG] TASK ARM Mn')"); p.set_defaults(f=cmd_analyze)
    p = sp.add_parser("cm-snippet"); p.set_defaults(f=cmd_snippet)
    p = sp.add_parser("errors"); p.add_argument("--out", required=True); p.add_argument("--top", type=int, default=12); p.set_defaults(f=cmd_errors)
    a = ap.parse_args()
    a.f(a)


if __name__ == "__main__":
    main()
