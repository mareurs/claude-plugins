#!/usr/bin/env python3
"""Codex status line: the rows of the code-status mod, drawn by Codex itself.

Codex starts this file as a stdio MCP server and reads one resource about once a second. Each read
carries a snapshot of the thread on screen; the answer is a tree of text and colors. The contract is
in ~/.codex/skills/.system/create-statusline (SKILL.md and references/statusline.d.ts).
"""

from __future__ import annotations

import importlib.util
import json
import re
import sys
import threading
import time
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
BUDDY = REPO / "buddy"

URI = "ui://code-status/footer"
STATE_KEY = "com.openai/codex-statusline-state"
TOOL = {
    "name": "statusline",
    "title": "code-status",
    "description": "Draws the Codex footer. Not for the model.",
    "inputSchema": {"type": "object", "properties": {}},
    "_meta": {
        "openai/ui": {"entrypoints": [{"type": "statusline", "resourceUri": URI}]},
        "ui": {"visibility": ["app"]},
    },
}

# The 256-color codes of the mod (77, 179, 167, 80, 173; badge 177 on 53) as RGB.
GREEN, YELLOW, RED, CYAN, ORANGE = "#5fd75f", "#d7af5f", "#d75f5f", "#5fd7d7", "#d7875f"
BADGE_FG, BADGE_BG = "#d787ff", "#5f005f"
RECON, RECON_ACTIVE = "#af5fff", "#ff87ff"
DIM = "#808080"

BAR = 5
MAX_LIMITS = 6  # gauges; Codex refuses a tree of more than 256 nodes
MAX_TEXT = 400  # characters of one text
CACHE_SECS = 3  # Codex reads every second; git and the buddy files are read less often
GIT_SECS = 10
WAIT_SECS = 0.5

_CONTROL = re.compile(r"\x1b\[[0-9;]*m|[\x00-\x1f\x7f]")
_cache: dict = {}


def _load(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


agy = _load("agy_statusline", REPO / "harnesses" / "agy" / "statusline.py")


# ---- reading ----------------------------------------------------------------------------------


def obj(value) -> dict:
    return value if isinstance(value, dict) else {}


def num(value) -> float | None:
    return value if isinstance(value, (int, float)) and not isinstance(value, bool) else None


def string(value) -> str:
    return _CONTROL.sub("", value)[:MAX_TEXT] if isinstance(value, str) else ""


def created_at(thread_id: str) -> float | None:
    """The time a thread began: its id is a UUIDv7, whose first 48 bits are Unix milliseconds."""
    digits = thread_id.replace("-", "")
    if not re.fullmatch(r"[0-9a-f]{12}7[0-9a-f]{19}", digits):
        return None
    return int(digits[:12], 16) / 1000


def buddy_info(cwd: str, thread_id: str) -> dict:
    """What buddy's hooks wrote about this thread, read with buddy's own code as the mod does."""
    try:
        if str(BUDDY) not in sys.path:
            sys.path.insert(0, str(BUDDY))
        from scripts import statusline as bs
        from scripts.skill_ledger import loaded_skills
        from scripts.specialist_labels import resolve_labels
        from scripts.state import load_state, session_state_path

        root = Path(cwd)
        active = load_state(session_state_path(root, thread_id)).get("active_specialists", [])
        labels = resolve_labels(active, plugin_root=BUDDY, project_root=root) if active else []
        cs, other = bs._partition_skills(loaded_skills(root, thread_id))
        return {
            "buddies": bs._format_specialists(active, labels),
            "cs": bs._format_skills(cs, label="cs"),
            "skills": bs._format_skills(other, label="skills"),
            "recon": bs._render_recon_badge(root, int(time.time()), session_id=thread_id),
        }
    except Exception:
        return {}


def _refresh(entry: dict, cwd: str, thread_id: str) -> None:
    try:
        buddy = buddy_info(cwd, thread_id) if cwd and thread_id else {}
        entry["info"] = (entry["info"][0], buddy)
        git = agy.git_info(cwd, timeout=GIT_SECS)
        entry["info"] = (git or entry["info"][0], buddy)  # a failed call keeps the last branch
    finally:
        entry["at"], entry["busy"] = time.monotonic(), False


def project_info(cwd: str, thread_id: str) -> tuple:
    """(git, buddy) of the thread's folder. Codex gives a read 5 seconds and `git status` can take longer on
    a loaded machine, so a thread reads them: this answers after WAIT_SECS with what is known by then."""
    key = (cwd, thread_id)
    entry = _cache.get(key)
    if entry is None:
        _cache.clear()
        entry = _cache[key] = {"info": (None, {}), "at": None, "busy": False}
    if not entry["busy"] and (entry["at"] is None or time.monotonic() - entry["at"] >= CACHE_SECS):
        entry["busy"] = True
        worker = threading.Thread(target=_refresh, args=(entry, cwd, thread_id), daemon=True)
        worker.start()
        worker.join(WAIT_SECS)
    return entry["info"]


# ---- drawing ----------------------------------------------------------------------------------


def text(value: str, color: str | None = None, bold: bool = False) -> dict:
    props: dict = {"preserveWhitespace": True}
    if color:
        props["color"] = color
    if bold:
        props["weight"] = "bold"
    return {"type": "text", "props": props, "children": [value]}


def row(children: list, gap: int = 1, wrap: bool = False, **props) -> dict:
    if wrap:
        props.update(wrap="wrap", rowGap=0)
    return {"type": "row", "props": {"gap": gap, **props}, "children": children}


def badge(value: str) -> dict:
    return row([text(f" {value} ", BADGE_FG)], gap=0, background=BADGE_BG)


def tone(pct: float) -> str:
    return RED if pct >= 85 else YELLOW if pct >= 60 else GREEN


def until(secs: float) -> str:
    mins = max(0, round(secs / 60))
    if mins >= 1440:
        return f"{mins // 1440}d{mins % 1440 // 60}h"
    return f"{mins // 60}h{mins % 60:02d}" if mins >= 60 else f"{mins}m"


def gauge(label: str, pct: float, tail: str = "", bar: bool = True) -> dict:
    color = tone(pct)
    parts = [text(label, DIM)]
    if bar:
        filled = max(0, min(BAR, int(pct / 100 * BAR + 0.5)))
        cells = [text("▰" * filled, color)] if filled else []
        if filled < BAR:
            cells.append(text("▱" * (BAR - filled), DIM))
        parts.append(row(cells, gap=0))
    parts.append(text(f"{int(pct + 0.5)}%", color, bold=True))
    if tail:
        parts.append(text(tail, DIM))
    return row(parts)


def context_gauge(usage: dict) -> list:
    context = obj(usage.get("context"))
    used, size, pct = (num(context.get(k)) for k in ("used_tokens", "context_window_size", "used_percentage"))
    # Codex's own percentage leaves out a base amount (1% beside 16k/258k); the mod's is tokens over window.
    if used is not None and size:
        pct = used / size * 100
    if pct is None:
        return []
    tail = f"{agy.fmt_tokens(used)}/{agy.fmt_tokens(size)}" if used is not None and size else ""
    return [gauge("ctx", max(0, pct), tail)]


def window_label(minutes: float) -> str:
    hours = max(1, round(minutes / 60))
    return f"{hours // 24}d" if hours % 24 == 0 else f"{hours}h"


def limit_gauges(account: dict, now: float) -> list:
    """One gauge for each window, the shortest first. Codex's own limit has a bar and its reset; any
    other limit has its name and the percentage only. A window past its reset holds an old figure."""
    found = []
    limits = account.get("rate_limits")
    for limit in limits if isinstance(limits, list) else []:
        limit = obj(limit)
        is_main = limit.get("limit_id") == "codex"
        for key in ("primary_limit", "secondary_limit"):
            window = obj(limit.get(key))
            pct, minutes, resets = (num(window.get(k)) for k in ("used_percent", "window_minutes", "resets_at"))
            if pct is None or (resets is not None and resets <= now):
                continue
            label = window_label(minutes) if minutes else "limit"
            if is_main:
                node = gauge(label, max(0, pct), f"↻{until(resets - now)}" if resets is not None else "")
            else:
                name = string(limit.get("limit_name")) or string(limit.get("limit_id"))
                node = gauge(f"{name[:20]} {label}".strip(), max(0, pct), bar=False)
            found.append((not is_main, minutes or 0, node))
    return [node for *_, node in sorted(found, key=lambda f: f[:2])[:MAX_LIMITS]]


def first_row(state: dict, now: float) -> dict:
    thread, config = obj(state.get("thread")), obj(state.get("config"))
    model, usage = obj(thread.get("model")), obj(thread.get("usage"))
    cwd = string(obj(thread.get("workspace")).get("cwd"))
    segments = []

    effort = string(model.get("reasoning_level"))
    name = string(model.get("display_name")) or "Codex"
    segments.append(badge(name + (f" ({effort})" if effort else "")))
    if directory := cwd.rstrip("/\\").replace("\\", "/").split("/")[-1] or cwd:
        segments.append(text(directory, CYAN))
    segments += context_gauge(usage)
    segments += limit_gauges(obj(state.get("account")), now)
    started = created_at(string(thread.get("id")))
    if started is not None:
        segments.append(text(f"⏱ {agy.fmt_duration_secs(now - started)}", DIM))
    segments.append(badge(string(config.get("profile")) or "codex"))
    cost = num(obj(usage.get("cost")).get("total_cost_usd"))
    if cost is not None:
        segments.append(text(f"${cost:.2f}", ORANGE))

    # The separator travels with the segment before it, so a narrow terminal breaks between segments.
    items = [row([s, text("│", DIM)]) for s in segments[:-1]] + segments[-1:]
    if obj(thread.get("agent")).get("state") in ("working", "thinking"):
        items.insert(0, text("●", YELLOW))
    return row(items, wrap=True)


def branch_nodes(git: tuple | None) -> list:
    if not git:
        return []
    branch, dirty, ahead, behind = git
    marks = [f"{mark}{n}" for mark, n in (("✱", dirty), ("↑", ahead), ("↓", behind)) if n]
    nodes = [text(f"⎇ {string(branch)}", CYAN, bold=True)]
    if marks:
        nodes.append(text(" ".join(marks), YELLOW if dirty else GREEN))
    return nodes


def labelled(line: str) -> list:
    label, _, rest = string(line).partition(": ")
    return [text(f"{label}:", DIM), text(rest)] if rest else []


def project_rows(cwd: str, thread_id: str) -> list:
    git, buddy = project_info(cwd, thread_id)
    recon = string(buddy.get("recon"))
    buddies = buddy.get("buddies")
    rows = [
        labelled(f"buddies: {buddies}") if buddies else [],
        labelled(buddy.get("cs"))
        + ([text(recon, RECON_ACTIVE if "•" in recon else RECON)] if recon else [])
        + branch_nodes(git),
        labelled(buddy.get("skills")),
    ]
    return [row(nodes, wrap=True) for nodes in rows if nodes]


def render(state: dict, now: float) -> dict:
    thread = obj(state.get("thread"))
    cwd = obj(thread.get("workspace")).get("cwd")
    rows = project_rows(cwd if isinstance(cwd, str) else "", string(thread.get("id")))
    return {"type": "col", "props": {"gap": 0}, "children": [first_row(state, now), *rows]}


def render_safe(state, now: float) -> dict:
    """Never raises: Codex stops reading a provider that answers wrongly, until the user picks it again."""
    try:
        return render(obj(state), now)
    except Exception as e:
        return text(f"code-status: {type(e).__name__}: {string(str(e))}", RED)


# ---- MCP over stdio ---------------------------------------------------------------------------


def respond(method: str, params) -> dict:
    if method == "initialize":
        return {
            "protocolVersion": "2025-06-18",
            "capabilities": {"tools": {}, "resources": {}},
            "serverInfo": {"name": "code-status", "version": "1.0"},
        }
    if method == "ping":
        return {}
    if method == "tools/list":
        return {"tools": [TOOL]}
    if method == "tools/call":
        return {"content": [{"type": "text", "text": f"The status line is the resource {URI}."}]}
    if method == "resources/list":
        return {"resources": [{"name": "footer", "uri": URI, "mimeType": "application/json"}]}
    if method == "resources/templates/list":
        return {"resourceTemplates": []}
    if method == "resources/read":
        params = obj(params)
        if params.get("uri") != URI:
            raise ValueError("Unknown resource URI")
        tree = render_safe(obj(params.get("_meta")).get(STATE_KEY), time.time())
        return {"contents": [{"uri": URI, "mimeType": "application/json", "text": json.dumps(tree, ensure_ascii=False)}]}
    raise KeyError(method)


def main() -> None:
    for line in sys.stdin.buffer:
        reply: dict = {"jsonrpc": "2.0", "id": None}
        try:
            request = json.loads(line)
            if not isinstance(request, dict) or not isinstance(request.get("method"), str):
                reply["error"] = {"code": -32600, "message": "Invalid request"}
            elif "id" not in request:
                continue
            else:
                reply["id"] = request["id"]
                reply["result"] = respond(request["method"], request.get("params"))
        except KeyError:
            reply["error"] = {"code": -32601, "message": "Method not found"}
        except json.JSONDecodeError:
            reply["error"] = {"code": -32700, "message": "Parse error"}
        except ValueError as e:
            reply["error"] = {"code": -32602, "message": str(e)}
        print(json.dumps(reply), flush=True)


if __name__ == "__main__":
    main()
