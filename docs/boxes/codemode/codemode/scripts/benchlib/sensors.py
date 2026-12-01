"""Sensors: read one run (claude -p JSON array, or a subagent .jsonl transcript) into one record."""
import json, re
from collections import Counter
from datetime import datetime


def load(path):
    with open(path, encoding="utf-8") as f:
        txt = f.read().strip()
    if txt.startswith("["):
        return json.loads(txt)
    return [json.loads(l) for l in txt.split("\n") if l.strip()]


def ts(e):
    t = e.get("timestamp")
    if not t:
        return None
    return datetime.fromisoformat(t.replace("Z", "+00:00")).timestamp()


def blocks(e):
    c = (e.get("message") or {}).get("content")
    return c if isinstance(c, list) else []


def result_len(b):
    c = b.get("content")
    if isinstance(c, str):
        return len(c), c
    if isinstance(c, list):
        s = "".join(x.get("text", "") for x in c if isinstance(x, dict))
        return len(s), s
    return 0, ""


def read_run(path):
    ev = load(path)
    seen, first_req, model = {}, None, None
    cache_read = cache_create = fresh = out = 0
    tools, nested = Counter(), Counter()
    use_ts, tool_wait, think_ms = {}, 0.0, 0
    bytes_total = bytes_max = errors = 0
    error_samples = []
    answer = ""
    stamps = [t for t in (ts(e) for e in ev) if t]
    for e in ev:
        if e.get("type") == "assistant":
            m = e["message"]
            u = m.get("usage") or {}
            tot = (u.get("input_tokens") or 0) + (u.get("cache_creation_input_tokens") or 0) + (u.get("cache_read_input_tokens") or 0)
            model = model or m.get("model")
            if tot > 0 and m["id"] not in seen:
                seen[m["id"]] = tot
                first_req = first_req if first_req is not None else tot
                cache_read += u.get("cache_read_input_tokens") or 0
                cache_create += u.get("cache_creation_input_tokens") or 0
                fresh += u.get("input_tokens") or 0
                out += u.get("output_tokens") or 0
            think_ms += e.get("thinking_duration_ms") or 0
            for b in blocks(e):
                if b.get("type") == "text" and b.get("text", "").strip():
                    answer = b["text"].strip()
                if b.get("type") == "tool_use":
                    tools[b["name"]] += 1
                    use_ts[b["id"]] = ts(e)
                    code = (b.get("input") or {}).get("code")
                    if isinstance(code, str):
                        for n in re.findall(r"tools\.([A-Za-z_][\w-]*)\(", code):
                            nested[n] += 1
        elif e.get("type") == "user":
            for b in blocks(e):
                if b.get("type") == "tool_result":
                    n, s = result_len(b)
                    bytes_total += n
                    bytes_max = max(bytes_max, n)
                    if b.get("is_error") or "McpToolError" in s[:300]:
                        errors += 1
                        error_samples.append(s[:200])
                    a, t = use_ts.get(b.get("tool_use_id")), ts(e)
                    if a and t and t >= a:
                        tool_wait += t - a
    res = next((e for e in ev if e.get("type") == "result"), {})
    if res.get("result"):
        answer = res["result"].strip()
    wall = (max(stamps) - min(stamps)) if len(stamps) > 1 else None
    if res.get("duration_ms"):
        wall = res["duration_ms"] / 1000.0
    return {
        "model": model, "requests": len(seen), "in": sum(seen.values()), "first_request": first_req,
        "cache_read": cache_read, "cache_create": cache_create, "fresh_in": fresh, "out": out,
        "turns": res.get("num_turns"), "tool_uses": sum(tools.values()), "tools": dict(tools),
        "nested_calls": sum(nested.values()), "nested": dict(nested),
        "result_bytes": bytes_total, "result_max": bytes_max, "errors": errors,
        "wall_s": wall, "api_s": (res.get("duration_api_ms") or 0) / 1000.0 or None,
        "tool_wait_s": round(tool_wait, 2), "think_s": round(think_ms / 1000.0, 2),
        "cost_usd": res.get("total_cost_usd"), "answer": answer, "answer_chars": len(answer),
        "is_error": res.get("is_error"), "error_samples": error_samples[:6],
    }


def score(rec, truth, norm):
    got = norm(rec["answer"])
    t = set(truth)
    hit = len(got & t)
    rec["recall"] = round(hit / len(t), 3) if t else 1.0
    rec["precision"] = round(hit / len(got), 3) if got else 0.0
    rec["ok"] = got == t
    # lenient: every truth line present and every extra line is prose (long), not a wrong short answer line
    rec["ok_lenient"] = t <= got and all(len(re.findall(r"(?<![\w/.])[A-Za-z]{3,}(?![\w/.(:])", x)) >= 3 for x in got - t)
    rec["missing"] = sorted(t - got)[:6]
    rec["extra"] = sorted(got - t)[:6]
    return rec
