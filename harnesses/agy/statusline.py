#!/usr/bin/env python3
"""Antigravity CLI (agy) statusLine script inspired by claude-plugins/code-status & buddy."""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path

E = "\x1b["
RESET = f"{E}0m"
DIM = f"{E}2m"
BOLD = f"{E}1m"
BADGE = f"{E}48;5;53m{E}38;5;177m"
EFFORT_FG = f"{E}38;5;225m"
GREEN = 77
YELLOW = 179
RED = 167
CYAN = 80
ORANGE = 173
PURPLE = 135
BRIGHT_PURPLE = 177
WHITE = 255

BAR = 5
CSI_RE = re.compile(r"\x1b\[[0-9;]*m")
WORKING_STATES = {"working", "thinking", "tool_use", "running", "streaming"}
RECON_FRESH_SECS = 30 * 60
FAMILY_META = (
    ("gemini", "✦", "Gemini", CYAN),
    ("3p", "✳", "Claude", ORANGE),
    ("claude", "✳", "Claude", ORANGE),
    ("gpt", "◎", "GPT", GREEN),
)


def fg(code: int, text: str) -> str:
    return f"{E}38;5;{code}m{text}{RESET}"


def tone(pct: float) -> int:
    if pct >= 85:
        return RED
    if pct >= 60:
        return YELLOW
    return GREEN


def visible_len(text: str) -> int:
    return len(CSI_RE.sub("", text))


def fmt_tokens(n: float | int) -> str:
    n = max(0.0, float(n))
    if n >= 1_000_000:
        val = n / 1_000_000
        return f"{val:.1f}M".replace(".0M", "M")
    if n >= 1000:
        return f"{round(n / 1000)}k"
    return str(round(n))


def fmt_duration_secs(secs: float) -> str:
    mins = max(0, int(secs // 60))
    if mins >= 60:
        return f"{mins // 60}h{mins % 60:02d}"
    return f"{mins}m"


def fmt_until(secs: float | None) -> str:
    if secs is None:
        return ""
    mins = max(0, round(secs / 60.0))
    if mins >= 2880:
        days = mins // 1440
        rem_h = (mins % 1440) // 60
        return f"{days}d{rem_h}h" if rem_h else f"{days}d"
    if mins >= 60:
        return f"{mins // 60}h{mins % 60:02d}"
    return f"{mins}m"


def parse_iso_epoch(raw: object) -> float | None:
    if isinstance(raw, (int, float)):
        return float(raw) / 1000.0 if raw > 1e12 else float(raw)
    if not isinstance(raw, str) or not raw.strip():
        return None
    try:
        dt = datetime.fromisoformat(raw.strip().replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.timestamp()
    except ValueError:
        return None


def terminal_cols(data: dict | None = None) -> int:
    if isinstance(data, dict):
        tw = data.get("terminal_width")
        if isinstance(tw, int) and tw > 0:
            return tw
    raw = os.environ.get("COLUMNS", "").strip()
    if raw.isdigit() and int(raw) > 0:
        return int(raw)
    try:
        return shutil.get_terminal_size((140, 24)).columns
    except OSError:
        return 140


def gauge_bar(pct: float) -> tuple[str, int]:
    pct_clamped = max(0.0, min(100.0, float(pct)))
    filled = max(0, min(BAR, round((pct_clamped / 100.0) * BAR)))
    c = tone(pct_clamped)
    bar = fg(c, "▰" * filled) + f"{DIM}{'▱' * (BAR - filled)}{RESET}"
    return bar, c


def gauge(key: str, label: str, pct: float, tail: str = "") -> tuple[str, str]:
    bar, c = gauge_bar(pct)
    pct_int = round(max(0.0, min(100.0, float(pct))))
    text = (
        f"{DIM}{label} {RESET}"
        + bar
        + f" {BOLD}{fg(c, f'{pct_int}%')}"
        + (f"{DIM} {tail}{RESET}" if tail else "")
    )
    return key, text


def git_info(cwd: str, timeout: float = 1.5) -> tuple[str, int, int, int] | None:
    if not cwd or not os.path.isdir(cwd):
        return None
    try:
        res = subprocess.run(
            ["git", "--no-optional-locks", "-C", cwd, "status", "-b", "--porcelain"],
            capture_output=True,
            text=True,
            timeout=timeout,
            check=False,
        )
    except Exception:
        return None
    if res.returncode != 0:
        return None
    lines = [line for line in res.stdout.splitlines() if line]
    if not lines:
        return None
    first = lines[0]
    head = first[3:] if first.startswith("## ") else ""
    if head.startswith("HEAD (no branch)"):
        branch = "detached"
    else:
        clean = head.removeprefix("No commits yet on ")
        branch = clean.split("...")[0].split(" ")[0].strip()
    if not branch:
        return None
    ahead_m = re.search(r"ahead (\d+)", head)
    behind_m = re.search(r"behind (\d+)", head)
    ahead = int(ahead_m.group(1)) if ahead_m else 0
    behind = int(behind_m.group(1)) if behind_m else 0
    dirty = max(0, len(lines) - 1)
    return branch, dirty, ahead, behind


def branch_label(data: dict, cwd: str) -> str:
    info = git_info(cwd) if cwd else None
    if info is None and isinstance(data.get("vcs"), dict):
        vcs = data["vcs"]
        branch = str(vcs.get("branch") or "").strip()
        if branch:
            info = (branch, 1 if vcs.get("dirty") else 0, 0, 0)
    if not info:
        return ""
    branch, dirty, ahead, behind = info
    marks = ""
    if dirty:
        marks += f" ✱{dirty}"
    if ahead:
        marks += f" ↑{ahead}"
    if behind:
        marks += f" ↓{behind}"
    label = f"{BOLD}{fg(CYAN, f'⎇ {branch}')}"
    if marks:
        label += fg(YELLOW if dirty else GREEN, marks)
    return label


def _unquote(val: object) -> str:
    if not isinstance(val, str):
        return ""
    s = val.strip()
    if len(s) >= 2 and s[0] == '"' and s[-1] == '"':
        try:
            decoded = json.loads(s)
            if isinstance(decoded, str):
                return decoded
        except Exception:
            return s[1:-1]
    return s


def _add_unique(items: list[str], value: str) -> None:
    if value and value not in items:
        items.append(value)


def scan_transcript(session_id: str, transcript_path: str = "") -> dict:
    """Incrementally read agy's transcript.jsonl for duration, skills, codescout usage, and tokens."""
    empty = {
        "started_at": None,
        "skills": [],
        "cs_guides": [],
        "cs_calls": 0,
        "last_tokens": None,
    }
    candidates: list[Path] = []
    if transcript_path:
        candidates.append(Path(transcript_path))
    if session_id:
        for app_dir in ("antigravity-cli", "antigravity"):
            candidates.append(
                Path.home()
                / ".gemini"
                / app_dir
                / "brain"
                / session_id
                / ".system_generated"
                / "logs"
                / "transcript.jsonl"
            )
    transcript = next((p for p in candidates if p.is_file()), None)
    if transcript is None:
        return empty

    cache_path = Path(tempfile.gettempdir()) / f"agy-statusline-{re.sub(r'[^a-zA-Z0-9_.-]', '_', session_id)}.json"
    state = {"offset": 0, **empty}
    try:
        if cache_path.is_file():
            cached = json.loads(cache_path.read_text(encoding="utf-8"))
            if isinstance(cached, dict):
                state.update(cached)
    except Exception:
        pass

    try:
        size = transcript.stat().st_size
    except OSError:
        return empty

    offset = int(state.get("offset") or 0)
    if offset > size or offset < 0:
        state = {"offset": 0, **empty}
        offset = 0

    if offset == size:
        return state

    try:
        with open(transcript, "r", encoding="utf-8", errors="replace") as f:
            f.seek(offset)
            chunk = f.read()
            new_offset = f.tell()
    except OSError:
        return state

    skills: list[str] = list(state.get("skills") or [])
    cs_guides: list[str] = list(state.get("cs_guides") or [])
    cs_calls = int(state.get("cs_calls") or 0)
    started_at = state.get("started_at")
    last_tokens = state.get("last_tokens")

    for line in chunk.splitlines():
        if not line.strip():
            continue
        try:
            obj = json.loads(line)
        except Exception:
            continue
        if not isinstance(obj, dict):
            continue

        if started_at is None:
            ts = parse_iso_epoch(obj.get("created_at"))
            if ts is not None:
                started_at = ts

        if obj.get("type") == "PLANNER_RESPONSE":
            in_tok = obj.get("input_tokens")
            cache_tok = obj.get("cache_read_tokens") or 0
            if isinstance(in_tok, (int, float)):
                last_tokens = int(in_tok) + int(cache_tok)

            tool_calls = obj.get("tool_calls")
            if isinstance(tool_calls, list):
                for tc in tool_calls:
                    if not isinstance(tc, dict):
                        continue
                    name = tc.get("name")
                    args = tc.get("args") if isinstance(tc.get("args"), dict) else {}
                    if name == "read_file":
                        path_str = _unquote(args.get("Path"))
                        if path_str.endswith("/SKILL.md") or path_str.endswith("\\SKILL.md"):
                            skill_name = Path(path_str).parent.name
                            _add_unique(skills, skill_name)
                    elif name == "call_mcp_tool":
                        srv = _unquote(args.get("ServerName"))
                        tool = _unquote(args.get("ToolName"))
                        if srv == "codescout":
                            cs_calls += 1
                            if tool == "get_guide":
                                raw_args = args.get("Arguments")
                                if isinstance(raw_args, str):
                                    try:
                                        raw_args = json.loads(raw_args)
                                    except Exception:
                                        raw_args = {}
                                if isinstance(raw_args, dict):
                                    topic = _unquote(raw_args.get("topic") or raw_args.get("guide"))
                                    if topic:
                                        _add_unique(cs_guides, topic)

    updated = {
        "offset": new_offset,
        "started_at": started_at,
        "skills": skills,
        "cs_guides": cs_guides,
        "cs_calls": cs_calls,
        "last_tokens": last_tokens,
    }
    try:
        tmp = cache_path.with_suffix(".tmp")
        tmp.write_text(json.dumps(updated), encoding="utf-8")
        tmp.replace(cache_path)
    except OSError:
        pass
    return updated


def read_buddy_session(cwd: str, session_id: str, now: float) -> dict:
    """Read optional .buddy/<sid>/ markers if present in project."""
    out = {"buddies": "", "recon": ""}
    if not cwd or not session_id:
        return out
    buddy_dir = Path(cwd) / ".buddy" / session_id
    if not buddy_dir.is_dir():
        return out

    try:
        state_file = buddy_dir / "state.json"
        if state_file.is_file():
            st = json.loads(state_file.read_text(encoding="utf-8"))
            active = st.get("active_specialists") or []
            if isinstance(active, list) and active:
                shorts = [s.split("-")[-1] if "-" in str(s) else str(s) for s in active]
                out["buddies"] = ", ".join(shorts)
    except Exception:
        pass

    try:
        active_marker = buddy_dir / "recon-active"
        loaded_marker = buddy_dir / "recon-loaded"
        active_fresh = active_marker.is_file() and (now - active_marker.stat().st_mtime <= RECON_FRESH_SECS)
        if active_fresh or loaded_marker.is_file():
            glyph = "recon•" if active_fresh else "recon"
            color = BRIGHT_PURPLE if active_fresh else PURPLE
            suffix = ""
            counts_file = buddy_dir / "recon-counts.json"
            if counts_file.is_file():
                cdata = json.loads(counts_file.read_text(encoding="utf-8"))
                parts = []
                if int(cdata.get("F", 0)) > 0:
                    parts.append(f"F{int(cdata['F'])}")
                if int(cdata.get("W", 0)) > 0:
                    parts.append(f"W{int(cdata['W'])}")
                if parts:
                    suffix = " " + "/".join(parts)
            out["recon"] = fg(color, f"[{glyph}{suffix}]")
    except Exception:
        pass
    return out


def extract_model(data: dict) -> tuple[str, str]:
    model = data.get("model")
    name = ""
    effort = ""
    if isinstance(model, dict):
        name = str(model.get("display_name") or model.get("id") or "").strip()
        model_id = str(model.get("id") or "").lower()
        effort = str(model.get("effort") or "").strip()
        if not effort:
            for lvl in ("high", "medium", "low", "max"):
                if model_id.endswith(f"-{lvl}"):
                    effort = lvl
                    break
    elif isinstance(model, str):
        name = model.strip()
    if not effort and isinstance(data.get("effort"), dict):
        effort = str(data["effort"].get("level") or "").strip()
    if effort and re.search(rf"\({re.escape(effort)}\)\s*$", name, re.IGNORECASE):
        effort = ""
    return name or "Antigravity", effort


def extract_image_badge(data: dict) -> str:
    """Detect image/vision capability if exposed in model/capabilities payload."""
    model = data.get("model") if isinstance(data.get("model"), dict) else {}
    caps = model.get("capabilities") if isinstance(model.get("capabilities"), dict) else {}
    for container in (model, caps, data):
        for key in ("supports_images", "supportsImages", "images", "vision", "image_input"):
            val = container.get(key)
            if isinstance(val, bool):
                return f"{fg(GREEN, '▣')} {DIM}img{RESET}" if val else f"{fg(RED, '▣')} {DIM}no-img{RESET}"
        mods = container.get("modalities") or container.get("input_modalities")
        if isinstance(mods, list):
            has_img = any("image" in str(m).lower() for m in mods)
            return f"{fg(GREEN, '▣')} {DIM}img{RESET}" if has_img else f"{fg(RED, '▣')} {DIM}no-img{RESET}"
    return ""


def extract_context(data: dict, fallback_tokens: int | None) -> tuple[float | None, str]:
    ctx = data.get("context_window")
    if not isinstance(ctx, dict):
        return None, ""
    pct = ctx.get("used_percentage")
    if pct is None:
        return None, ""
    try:
        pct_val = float(pct)
    except (TypeError, ValueError):
        return None, ""

    size = ctx.get("context_window_size")
    usage = ctx.get("current_usage")
    used_tokens = None
    if isinstance(usage, dict):
        total = 0
        has_any = False
        for k in ("input_tokens", "cache_read_input_tokens", "cache_creation_input_tokens"):
            v = usage.get(k)
            if isinstance(v, (int, float)):
                total += int(v)
                has_any = True
        if has_any:
            used_tokens = total
    if used_tokens is None:
        used_tokens = fallback_tokens
    if used_tokens is None and isinstance(size, (int, float)) and size > 0:
        used_tokens = round(float(size) * pct_val / 100.0)

    tail = ""
    if used_tokens is not None and isinstance(size, (int, float)) and size > 0:
        tail = f"{fmt_tokens(used_tokens)}/{fmt_tokens(size)}"
    elif used_tokens is not None:
        tail = fmt_tokens(used_tokens)
    return pct_val, tail


def _parse_quota_bucket(bucket_id: str, block: dict, now: float) -> tuple[str, str, float, str] | None:
    if block.get("disabled") is True:
        return None
    rem = block.get("remaining_fraction")
    if not isinstance(rem, (int, float)):
        return None
    bid = bucket_id.lower()
    family = "other"
    for fam, _, _, _ in FAMILY_META:
        if fam in bid:
            family = fam
            break
    if any(tok in bid for tok in ("5h", "five_hour", "five-hour")):
        window = "5h"
    elif any(tok in bid for tok in ("weekly", "7d", "seven_day", "seven-day")):
        window = "7d"
    else:
        return None

    used_pct = max(0.0, min(100.0, (1.0 - float(rem)) * 100.0))
    reset_secs: float | None = None
    if isinstance(block.get("reset_in_seconds"), (int, float)):
        reset_secs = max(0.0, float(block["reset_in_seconds"]))
    elif block.get("reset_time") is not None:
        ts = parse_iso_epoch(block.get("reset_time"))
        if ts is not None:
            reset_secs = max(0.0, ts - now)

    tail = ""
    if reset_secs is not None and reset_secs > 0 and (used_pct > 0 or window == "5h"):
        tail = f"↻{fmt_until(reset_secs)}"
    return family, window, used_pct, tail


def format_quota_segments(data: dict, model_name: str, now: float) -> list[tuple[str, str]]:
    """Render per-family quota gauges (e.g. ✦ Gemini 5h/7d, ✳ Claude 5h/7d)."""
    by_family: dict[str, dict[str, tuple[float, str]]] = {}

    quota = data.get("quota")
    if isinstance(quota, dict):
        for bucket_id, block in quota.items():
            if not isinstance(block, dict):
                continue
            parsed = _parse_quota_bucket(str(bucket_id), block, now)
            if parsed is None:
                continue
            fam, win, pct, tail = parsed
            by_family.setdefault(fam, {})[win] = (pct, tail)

    rates = data.get("rate_limits")
    if not by_family and isinstance(rates, dict):
        active_fam = next((f for f, _, _, _ in FAMILY_META if f in model_name.lower()), "claude")
        for kind, win in (("five_hour", "5h"), ("seven_day", "7d")):
            block = rates.get(kind)
            if isinstance(block, dict) and isinstance(block.get("used_percentage"), (int, float)):
                tail = ""
                if block.get("resets_at") is not None:
                    ts = parse_iso_epoch(block.get("resets_at"))
                    if ts is not None:
                        tail = f"↻{fmt_until(max(0.0, ts - now))}"
                by_family.setdefault(active_fam, {})[win] = (float(block["used_percentage"]), tail)

    segs: list[tuple[str, str]] = []
    ordered_fams = [m for m in FAMILY_META if m[0] in by_family]
    # Active model's family first
    ordered_fams.sort(key=lambda m: 0 if m[0] in model_name.lower() else 1)

    for fam, icon, label, icon_color in ordered_fams:
        windows = by_family[fam]
        parts: list[str] = [f"{fg(icon_color, icon)} {BOLD}{fg(WHITE, label)}{RESET}"]
        for win in ("5h", "7d"):
            if win not in windows:
                continue
            pct, tail = windows[win]
            bar, c = gauge_bar(pct)
            pct_int = round(pct)
            piece = f"{DIM}{win} {RESET}{bar} {BOLD}{fg(c, f'{pct_int}%')}"
            if tail:
                piece += f"{DIM} {tail}{RESET}"
            parts.append(piece)
        segs.append((f"quota:{fam}", " ".join(parts)))
    return segs


def extract_cost(data: dict) -> tuple[float | None, int | None]:
    cost = data.get("cost")
    usd = None
    dur_ms = None
    if isinstance(cost, dict):
        for k in ("total_cost_usd", "usd", "estimated"):
            if isinstance(cost.get(k), (int, float)):
                usd = float(cost[k])
                break
        if isinstance(cost.get("total_duration_ms"), (int, float)):
            dur_ms = int(cost["total_duration_ms"])
    elif isinstance(cost, (int, float)):
        usd = float(cost)
    return usd, dur_ms


def count_active(val: object) -> int:
    if isinstance(val, int):
        return max(0, val)
    if isinstance(val, list):
        done_states = {"completed", "done", "failed", "cancelled", "canceled", "killed", "stopped"}
        active = 0
        for item in val:
            if isinstance(item, dict):
                st = str(item.get("status") or item.get("state") or "").strip().lower()
                if st and st in done_states:
                    continue
            active += 1
        return active
    if isinstance(val, dict):
        for k in ("active", "running", "count"):
            if isinstance(val.get(k), int):
                return max(0, int(val[k]))
    return 0


def format_skills_row(label: str, items: list[str], cap: int = 12) -> str:
    if not items:
        return ""
    ordered = list(items)
    if "reconnaissance" in ordered:
        ordered.remove("reconnaissance")
        ordered.insert(0, "reconnaissance")
    shown = ", ".join(ordered[:cap]) + (" …" if len(ordered) > cap else "")
    return f"{DIM}{label}: {RESET}{shown}"


def render(data: dict) -> str:
    now = time.time()

    ws = data.get("workspace") if isinstance(data.get("workspace"), dict) else {}
    cwd = str(ws.get("current_dir") or data.get("cwd") or ws.get("project_dir") or "")
    sid = str(data.get("session_id") or data.get("conversation_id") or "").strip()

    tr = scan_transcript(sid, str(data.get("transcript_path") or ""))
    buddy = read_buddy_session(cwd, sid, now)

    state = str(data.get("agent_state") or data.get("state") or data.get("status") or "").strip().lower()
    lead = f"{fg(YELLOW, '●')} " if state in WORKING_STATES else ""

    segs: list[tuple[str, str]] = []
    model_name, effort = extract_model(data)
    effort_sfx = f" {EFFORT_FG}· {effort}" if effort else ""
    segs.append(("model", f"{BADGE} {model_name}{effort_sfx} {RESET}"))

    ctx_pct, ctx_tail = extract_context(data, tr.get("last_tokens"))
    if ctx_pct is not None:
        segs.append(gauge("ctx", "ctx", ctx_pct, ctx_tail))

    quota_segs = format_quota_segments(data, model_name, now)

    usd, dur_ms = extract_cost(data)
    elapsed_secs = None
    if dur_ms is not None:
        elapsed_secs = dur_ms / 1000.0
    elif tr.get("started_at") is not None:
        elapsed_secs = max(0.0, now - float(tr["started_at"]))
    if elapsed_secs is not None:
        segs.append(("time", f"{DIM}⏱ {fmt_duration_secs(elapsed_secs)}{RESET}"))

    img_badge = extract_image_badge(data)
    if img_badge:
        segs.append(("img", img_badge))

    tier = str(data.get("plan_tier") or "").strip()
    if tier:
        segs.append(("tier", f"{BADGE} {tier} {RESET}"))

    if usd is not None and usd > 0:
        segs.append(("cost", fg(ORANGE, f"${usd:.2f}")))

    cols = terminal_cols(data)
    sep = f"{DIM} │ {RESET}"

    def line_width(items: list[tuple[str, str]], prefix_w: int = 0) -> int:
        return sum(visible_len(t) for _, t in items) + 3 * max(0, len(items) - 1) + prefix_w

    # Try keeping quotas inline on row 1 if they fit; otherwise move quotas to their own row 2
    row1_with_quotas = segs[:2] + quota_segs + segs[2:]
    extra_quota_row: list[tuple[str, str]] = []
    if quota_segs and line_width(row1_with_quotas, visible_len(lead) + 1) <= cols - 2:
        segs = row1_with_quotas
    else:
        extra_quota_row = quota_segs
        for drop_key in ("tier", "img", "cost", "time", "ctx"):
            if line_width(segs, visible_len(lead) + 1) <= cols - 2:
                break
            segs = [(k, t) for k, t in segs if k != drop_key]

    rows = [f" {lead}{sep.join(t for _, t in segs)}"]
    if extra_quota_row:
        rows.append(f" {sep.join(t for _, t in extra_quota_row)}")

    if buddy["buddies"]:
        rows.append(f" {DIM}buddies: {RESET}{buddy['buddies']}")

    cs_skills = [s for s in tr["skills"] if s.startswith("codescout")]
    other_skills = [s for s in tr["skills"] if not s.startswith("codescout")]

    cs_parts: list[str] = []
    if cs_skills:
        cs_parts.append(format_skills_row("cs", cs_skills))
    elif tr["cs_guides"]:
        cs_parts.append(format_skills_row("cs", tr["cs_guides"]))
    elif tr["cs_calls"]:
        cs_parts.append(f"{DIM}cs: {RESET}{tr['cs_calls']} calls")

    if buddy["recon"]:
        cs_parts.append(buddy["recon"])

    if cwd:
        directory = Path(cwd)
        label = "".join(char for char in (directory.name or directory.anchor) if char.isprintable())
        if label:
            cs_parts.append(fg(CYAN, label))

    git_seg = branch_label(data, cwd)
    if git_seg:
        cs_parts.append(git_seg)

    if cs_parts:
        rows.append(f" {' '.join(cs_parts)}")

    if other_skills:
        rows.append(f" {format_skills_row('skills', other_skills)}")

    sub_n = count_active(data.get("subagents"))
    bg_n = count_active(data.get("bg_tasks"))
    runtime_parts: list[str] = []
    if sub_n:
        runtime_parts.append(f"{DIM}subagents:{RESET} {fg(CYAN, str(sub_n))}")
    if bg_n:
        runtime_parts.append(f"{DIM}bg:{RESET} {fg(YELLOW, str(bg_n))}")
    if runtime_parts:
        rows.append(f" {sep.join(runtime_parts)}")

    return "\n".join(rows)


def main() -> int:
    try:
        raw = sys.stdin.read().strip()
        data = json.loads(raw) if raw else {}
        if not isinstance(data, dict):
            data = {}
    except Exception:
        data = {}
    print(render(data))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
