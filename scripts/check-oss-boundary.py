#!/usr/bin/env python3
"""OSS boundary leak-guard for claude-plugins.

Checks:
1. Private sibling tokens configured via `<repo>/.codescout/private-tokens.txt`
   (gitignored, one token per line, `#` comments and blank lines ignored; also
   checks the main checkout's copy when running in a linked worktree) and/or
   `CODESCOUT_PRIVATE_TOKENS` (comma-, semicolon-, or newline-separated).
   - Scans tracked file paths (`git ls-files`) for case-insensitive token matches.
   - Scans tracked file contents (or staged blobs in `--staged` pre-commit mode)
     for case-insensitive word-boundary token matches.
2. When `codescout` is available on PATH and `docs/boxes` exists, runs
   `LIBRARIAN_WORKSPACE="" codescout box check --json` and fails if
   `findings.cross_repo`, `findings.problems`, or `root_problems` is non-empty.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

PRIVATE_TOKENS_REL = ".codescout/private-tokens.txt"
PRIVATE_TOKENS_ENV = "CODESCOUT_PRIVATE_TOKENS"


def main_checkout_root(root: Path) -> Path:
    git = root / ".git"
    if git.is_file():
        lines = git.read_text(encoding="utf-8", errors="replace").strip().splitlines()
        if lines:
            match = re.match(r"gitdir:\s*(.+?)/\.git/worktrees/[^/]+/?$", lines[0])
            if match:
                return Path(match.group(1))
    return root


def load_private_tokens(root: Path) -> list[str]:
    tokens: list[str] = []
    seen: set[str] = set()
    files = [root / PRIVATE_TOKENS_REL]
    main = main_checkout_root(root)
    if main != root:
        files.append(main / PRIVATE_TOKENS_REL)
    for path in files:
        try:
            text = path.read_text(encoding="utf-8")
        except OSError:
            continue
        for raw in text.splitlines():
            line = raw.strip()
            if not line or line.startswith("#"):
                continue
            key = line.casefold()
            if key not in seen:
                seen.add(key)
                tokens.append(line)
    env_val = os.environ.get(PRIVATE_TOKENS_ENV, "")
    for raw in re.split(r"[,;\n]", env_val):
        tok = raw.strip()
        if not tok:
            continue
        key = tok.casefold()
        if key not in seen:
            seen.add(key)
            tokens.append(tok)
    return tokens


def content_pattern(tokens: list[str]) -> re.Pattern[str]:
    ordered = sorted(tokens, key=len, reverse=True)
    body = "|".join(re.escape(t) for t in ordered)
    return re.compile(r"(?<![A-Za-z0-9_])(?:" + body + r")(?![A-Za-z0-9_])", re.IGNORECASE)


def path_pattern(tokens: list[str]) -> re.Pattern[str]:
    ordered = sorted(tokens, key=len, reverse=True)
    body = "|".join(re.escape(t) for t in ordered)
    return re.compile(body, re.IGNORECASE)


def git_lines(root: Path, args: list[str]) -> list[str]:
    proc = subprocess.run(
        ["git", "-C", str(root), *args],
        capture_output=True,
        check=True,
    )
    raw = proc.stdout
    if not raw:
        return []
    return [p.decode("utf-8", errors="replace") for p in raw.split(b"\0") if p]


def check_tokens(root: Path, tokens: list[str], staged: bool) -> list[str]:
    if not tokens:
        return []
    p_pat = path_pattern(tokens)
    c_pat = content_pattern(tokens)
    hits: list[str] = []

    if staged:
        all_paths = git_lines(root, ["ls-files", "--cached", "-z"])
        content_paths = git_lines(
            root, ["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"]
        )
    else:
        all_paths = git_lines(root, ["ls-files", "-z"])
        content_paths = all_paths

    for rel in all_paths:
        if p_pat.search(rel):
            hits.append(f"path: {rel}")

    for rel in content_paths:
        if staged:
            proc = subprocess.run(
                ["git", "-C", str(root), "show", f":{rel}"],
                capture_output=True,
            )
            if proc.returncode != 0:
                continue
            data = proc.stdout
        else:
            fpath = root / rel
            if not fpath.is_file() or fpath.is_symlink():
                continue
            try:
                data = fpath.read_bytes()
            except OSError:
                continue
        if b"\0" in data:
            continue
        text = data.decode("utf-8", errors="replace")
        for lineno, line in enumerate(text.splitlines(), start=1):
            if c_pat.search(line):
                hits.append(f"content: {rel}:{lineno}")

    return hits


def check_box_umbrella_free(root: Path) -> list[str]:
    if not (root / "docs" / "boxes").is_dir():
        return []
    codescout = shutil.which("codescout")
    if not codescout:
        return []
    env = os.environ.copy()
    env["LIBRARIAN_WORKSPACE"] = ""

    def run_json(args: list[str], label: str) -> tuple[dict | None, str | None]:
        proc = subprocess.run(
            [codescout, *args],
            cwd=str(root),
            env=env,
            capture_output=True,
            text=True,
        )
        try:
            payload = json.loads(proc.stdout)
        except json.JSONDecodeError as exc:
            return None, f"{label}: invalid JSON (exit {proc.returncode}): {exc}"
        if payload.get("shown") is False:
            reason = payload.get("not_shown") or f"exit {proc.returncode}"
            return None, f"{label}: refused ({reason})"
        return payload, None

    errors: list[str] = []
    payload, err = run_json(["box", "check", "--json"], "box check --json")
    if err:
        errors.append(err)
    elif payload is not None:
        findings = payload.get("findings") or {}
        for key in ("cross_repo", "problems"):
            for item in findings.get(key) or []:
                errors.append(f"box check ({key}): {item}")
        for item in payload.get("root_problems") or []:
            errors.append(f"box check (root_problems): {item}")

    listing, list_err = run_json(["box", "--json"], "box --json")
    if list_err:
        errors.append(list_err)
    elif listing is not None:
        default_scope = (payload or {}).get("findings", {}).get("scope", "")
        for coll in listing.get("collections") or []:
            addr = coll.get("address")
            if not addr:
                continue
            if f"check: {addr} (" in default_scope:
                continue
            coll_payload, coll_err = run_json(
                ["box", addr, "check", "--json"], f"box {addr} check --json"
            )
            if coll_err:
                errors.append(coll_err)
                continue
            assert coll_payload is not None
            for key in ("cross_repo", "problems"):
                for item in coll_payload.get(key) or []:
                    errors.append(f"box {addr} check ({key}): {item}")
    return errors


def resolve_repo_root(arg: str | None) -> Path:
    if arg:
        return Path(arg).resolve()
    proc = subprocess.run(
        ["git", "rev-parse", "--show-toplevel"],
        capture_output=True,
        text=True,
        check=True,
    )
    return Path(proc.stdout.strip()).resolve()


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description="OSS boundary leak-guard.")
    parser.add_argument("--repo", default=None, help="Repository root (default: git top-level)")
    parser.add_argument(
        "--staged",
        action="store_true",
        help="Pre-commit mode: scan staged blobs and index paths.",
    )
    parser.add_argument(
        "--skip-box-check",
        action="store_true",
        help="Skip `LIBRARIAN_WORKSPACE=\"\" codescout box check --json`.",
    )
    args = parser.parse_args(argv)

    root = resolve_repo_root(args.repo)
    tokens = load_private_tokens(root)
    failures: list[str] = []
    failures.extend(check_tokens(root, tokens, staged=args.staged))
    if not args.skip_box_check:
        failures.extend(check_box_umbrella_free(root))

    if failures:
        print("✗ OSS boundary check failed:", file=sys.stderr)
        for line in failures:
            print(f"  - {line}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
