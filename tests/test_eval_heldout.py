"""Held-out cases stay clean: a skill text that repeats one is graded on its own words.

A case with `held_out` in its `targets` is written without reading the skill. When a skill text
later takes over a phrase or an identifier of such a case, a pass no longer says that the skill
helps on work it has not seen. Take the phrase out of the skill, or write a new held-out case.
"""

from __future__ import annotations

from pathlib import Path
import re
import sys

import pytest

REPO_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO_ROOT / "eval" / "scripts"))

import matrix  # noqa: E402

FIXTURES = REPO_ROOT / "eval" / "fixtures"
SHINGLE = 6
# Names of codescout's tools and parameters: a text about codescout and a case about it both need them.
PUBLIC_NAMES = {"run_command", "read_file", "edit_file", "edit_code", "start_line", "end_line"}
BUILTINS = {p.parent.name for p in (REPO_ROOT / "buddy" / "skills").glob("*/SKILL.md")}


def held_out(suite: dict) -> list[dict]:
    return [c for c in suite["cases"] if "held_out" in (c.get("targets") or [])]


def shared_phrases(skill_text: str, case: dict) -> set[str]:
    """Runs of SHINGLE words, and snake_case names, that the case shares with the skill."""

    def parts(text: str) -> set[str]:
        words = re.findall(r"[a-z0-9_]+", text.lower())
        runs = {" ".join(words[i : i + SHINGLE]) for i in range(len(words) - SHINGLE + 1)}
        return runs | {w for w in words if re.fullmatch(r"[a-z0-9]+(_[a-z0-9]+)+", w)}

    case_text = "\n".join([case["user_message"], *(r["claim"] for r in case.get("rubric", []))])
    return (parts(skill_text) & parts(case_text)) - PUBLIC_NAMES


def buddy_suites() -> list[tuple[str, dict]]:
    # Buddy specialists only: the suites of other plugins quote tool names and tool results, which
    # their skill texts must quote too.
    loaded = [(p.parent.name, matrix.load_suite(p)) for p in sorted(FIXTURES.glob("*/suite.yaml"))]
    return [(slug, s) for slug, s in loaded if s["specialist"].split(":")[0] in BUILTINS]


def test_shared_phrases_sees_a_phrase_and_a_name():
    case = {"user_message": "The test fails 1 in 15 runs with remaining_seats = -1.", "rubric": []}
    assert "remaining_seats" in shared_phrases("asks about `remaining_seats`", case)
    assert shared_phrases("A test fails 1 in 15 runs with noise", case)
    assert not shared_phrases("A flaky test fails sometimes", case)


@pytest.mark.parametrize("slug,suite", buddy_suites(), ids=lambda v: v if isinstance(v, str) else "")
def test_no_skill_text_repeats_a_held_out_case(slug: str, suite: dict):
    cases = held_out(suite)
    assert len(cases) >= 2, f"{slug}: a buddy specialist needs at least 2 held-out cases"
    _, text, _ = matrix.load_arm_payload(suite["specialist"], "with", suite)
    shared = {c["id"]: sorted(found) for c in cases if (found := shared_phrases(text, c))}
    assert not shared, f"{slug}: the skill text repeats its held-out cases: {shared}"
