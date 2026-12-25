#!/usr/bin/env python3
"""Make a machine with made-up transcripts and known answers, for the evals of transcripts-miner.

usage: make-fixture.py <empty or new folder> [<file for the answers>]

It writes <folder>/repo (a git repository), <folder>/home (two Claude Code profiles), <folder>/env (source it before
each command: it sets HOME). The answers go only to the file you name: keep it where a run does not find it.
They come from the plan of the sessions below, never from tx.py.
"""
import json
import os
import random
import subprocess
import sys
import uuid as uuidlib
from datetime import datetime, timedelta, timezone
from pathlib import Path

RUN = "mcp__codescout__run_command"
rng = random.Random(7)
now = datetime.now(timezone.utc)


def uid():
    return str(uuidlib.UUID(int=rng.getrandbits(128), version=4))


class Conversation:
    """One transcript file: rows in the shapes of references/claude-code-linux.md, and what really happened."""

    def __init__(self, session, cwd, start, agent=None):
        self.session, self.cwd, self.clock, self.agent = session, str(cwd), start, agent
        self.rows, self.tokens, self.commands, self.failures = [], 0, [], []

    def add(self, kind, **extra):
        self.clock += timedelta(seconds=rng.randint(2, 40))
        row = {"parentUuid": self.rows[-1]["uuid"] if self.rows else None, "isSidechain": bool(self.agent), "type": kind,
               "uuid": uid(), "timestamp": self.clock.strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z",
               "sessionId": self.session, "cwd": self.cwd, "version": "2.1.300", "userType": "external", **extra}
        self.rows.append(row)
        return row

    def ask(self, text):
        origin = {} if self.agent else {"origin": {"kind": "human"}, "promptSource": "typed"}
        self.add("user", message={"role": "user", "content": text}, **origin)

    def call(self, name, given, answer, is_error=None, failure=None):
        """One message of the model with a text and a tool call: two lines, the same id and usage on both."""
        out = rng.randint(40, 900)
        self.tokens += out
        head = {"id": "msg_" + uid()[:20], "role": "assistant", "model": "claude-sonnet-5-6",
                "usage": {"input_tokens": 3, "cache_creation_input_tokens": rng.randint(200, 2000),
                          "cache_read_input_tokens": rng.randint(20000, 90000), "output_tokens": out}}
        tid = "toolu_" + uid()[:20]
        self.add("assistant", message={**head, "content": [{"type": "text", "text": "Next step."}]})
        self.add("assistant", message={**head, "content": [{"type": "tool_use", "id": tid, "name": name, "input": given}]})
        block = {"type": "tool_result", "tool_use_id": tid, "content": answer}
        if is_error is not None:
            block["is_error"] = is_error
        self.add("user", message={"role": "user", "content": [block]})
        self.commands.append(given.get("command"))
        if failure:
            self.failures.append(failure)

    def shell(self, command, code=0, out="ok", err="", failure=None, **more):
        answer = json.dumps({"exit_code": code, "stdout": out, "stderr": err, **more})
        self.call(RUN, {"command": command}, [{"type": "text", "text": answer}], failure=failure)


def work(talk, steps, timeouts=0, refusals=0, unread=0, greps=0, repeats=0):
    """A mix of good calls and the planned failures, in a random order."""
    plan = ["timeout"] * timeouts + ["refusal"] * refusals + ["unread"] * unread + ["grep"] * greps + ["repeat"] * repeats
    plan += ["good"] * (steps - len(plan))
    rng.shuffle(plan)
    talk.ask("Please go on with the export module.")
    for n, step in enumerate(plan):
        mark = f"{talk.session[:4]}{(talk.agent or '')[-3:]}{n}"
        if step == "timeout":
            talk.shell(f"cargo test case_{mark}", code=None, out="", err="Command timed out after 30 seconds", timed_out=True, failure="timeout")
        elif step == "refusal":  # half of them went through a pipe, so the exit code is 0
            talk.shell(f"codescout box bugs take {mark} | tail -3", code=0 if n % 2 else 2, out="NOT DONE — box quality/bugs has no verb \"take\"", failure="refusal")
        elif step == "unread":
            talk.call("Edit", {"file_path": f"src/{mark}.rs"}, "<tool_use_error>File has not been read yet. Read it first.</tool_use_error>", True, "unread")
        elif step == "grep":
            talk.shell(f"grep -rn token_{mark} src", code=1, out="")
        elif step == "repeat":
            talk.shell(f"git status --short {mark}")
            talk.shell(f"git status --short {mark}")
        elif rng.random() < 0.3:
            talk.call("Read", {"file_path": f"src/{mark}.rs"}, "fn main() {}")
        else:
            talk.shell(f"ls src/{mark}")


def main():
    root = Path(sys.argv[1]).resolve()
    if root.exists() and any(root.iterdir()):
        sys.exit(f"{root} is not empty")
    repo, home = root / "repo", root / "home"
    (repo / ".codescout").mkdir(parents=True)
    (repo / ".codescout" / "project.toml").write_text('[project]\nname = "exporter"\n')
    (repo / ".gitignore").write_text("/.codescout/\n/.codescout/derived.db*\n")
    (repo / "README.md").write_text("# exporter\n")
    git = ["git", "-C", str(repo), "-c", "user.name=dev", "-c", "user.email=dev@example.com"]
    for argv in (["init", "-q", "-b", "main"], ["config", "user.name", "dev"], ["config", "user.email", "dev@example.com"],
                 ["add", ".gitignore", "README.md"], ["commit", "-q", "-m", "start"]):
        subprocess.run(git + argv, check=True)

    def write(profile, talk, rows=None, tail=""):
        folder = home / profile / "projects" / talk.cwd.replace("/", "-").replace(".", "-")
        path = folder / f"{talk.session}.jsonl" if not talk.agent else folder / talk.session / "subagents" / f"{talk.agent}.jsonl"
        path.parent.mkdir(parents=True, exist_ok=True)
        lines = [{"type": "mode", "mode": "default", "sessionId": talk.session}, *(rows or talk.rows)]
        path.write_text("".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) + "\n" for r in lines) + tail, encoding="utf-8")
        os.utime(path, (talk.clock.timestamp(),) * 2)

    counted = []
    ago = lambda days: now - timedelta(days=days)  # noqa: E731
    # five plain sessions of this week, one of them in a folder below the repository
    for i, day in enumerate((5.5, 4.5, 3.5, 2.5, 1.5)):
        talk = Conversation(uid(), repo / "src" if i == 3 else repo, ago(day))
        work(talk, 30, timeouts=2, refusals=1, unread=1, greps=4, repeats=1)
        write(".claude" if i % 2 else ".claude-work", talk)
        counted.append(talk)
    # a subagent of the first one, at the same time as its parent
    helper = Conversation(counted[0].session, repo, ago(5.5), agent="agent-" + uid()[:8])
    work(helper, 25, timeouts=3, refusals=3, unread=1, greps=3, repeats=2)
    write(".claude-work", helper)
    counted.append(helper)
    # the second session was moved: the other profile holds an older, shorter copy
    write(".claude-work", counted[1], rows=counted[1].rows[:60])
    # a fork of the third session: it repeats the first turns, then goes on
    source = counted[2]
    fork = Conversation(uid(), repo, ago(1.2))
    copied = [{**r, "sessionId": fork.session, "forkedFrom": {"sessionId": source.session, "messageUuid": r["uuid"]}} for r in source.rows[:46]]
    work(fork, 12, timeouts=1, refusals=2, unread=2, greps=2, repeats=1)
    write(".claude", fork, rows=copied + fork.rows)
    counted.append(fork)
    # a session that still runs: its last line is half written
    live = Conversation(uid(), repo, ago(0.2))
    work(live, 10, greps=1, repeats=1)
    write(".claude", live, tail='{"parentUuid":null,"type":"assistant","uuid":"' + uid() + '","message":{"id":"msg_x","usa')
    counted.append(live)
    # what must not count: a sibling project of this week, and this project 40 days ago
    for cwd, day in ((root / "repo-old", 2), (repo, 40)):
        other = Conversation(uid(), cwd, ago(day))
        work(other, 20, timeouts=4, refusals=2, unread=2, repeats=3)
        write(".claude", other)

    failures = [f for talk in counted for f in talk.failures]
    truth = {
        "token-total": [sum(t.tokens for t in counted)],
        "failed-calls": [failures.count(kind) for kind in ("timeout", "refusal", "unread")],
        "new-question": [sum(a == b and a is not None for t in counted for a, b in zip(t.commands, t.commands[1:]))],
    }
    if len(sys.argv) > 2:
        Path(sys.argv[2]).write_text(json.dumps(truth) + "\n")
    real = Path.home()
    (root / "env").write_text(
        f"export HOME={home}\nunset CLAUDE_CONFIG_DIR TX_PROFILES\n"
        f"export XDG_STATE_HOME={root / 'state'} XDG_CACHE_HOME={os.environ.get('XDG_CACHE_HOME', real / '.cache')} "
        f"XDG_DATA_HOME={os.environ.get('XDG_DATA_HOME', real / '.local/share')}\ncd {repo}\n")
    print(f"made {root}")


if __name__ == "__main__":
    main()
