"""Unit tests for eval/scripts/matrix.py deterministic checks, judge validation,
rule-file splitting, and delta classification (no live LLM calls).
"""

from __future__ import annotations

import json
from pathlib import Path
import sys

import pytest

REPO_ROOT = Path(__file__).resolve().parents[1]
SCRIPTS_DIR = REPO_ROOT / "eval" / "scripts"
sys.path.insert(0, str(SCRIPTS_DIR))

import matrix  # noqa: E402


def test_strip_frontmatter_removes_yaml_header():
    raw = "---\nname: prompt-hamsa\ndescription: test\n---\n\n# The Prompt Hamsa\nBody."
    assert matrix.strip_frontmatter(raw) == "# The Prompt Hamsa\nBody."
    assert matrix.strip_frontmatter("# No Frontmatter\nBody.") == "# No Frontmatter\nBody."


def test_resolve_model_aliases_and_custom_specs():
    assert matrix.resolve_model("sonnet-5.6") == ("sonnet-5.6", "claude", "claude-sonnet-5-6")
    assert matrix.resolve_model("opus-5.6") == ("opus-5.6", "claude", "claude-opus-5-6")
    assert matrix.resolve_model("hydrogen") == ("hydrogen", "agy", "gemini-4-hydrogen-high")
    assert matrix.resolve_model("neon") == ("neon", "agy", "gemini-4-neon-high")
    assert matrix.resolve_model("claude:claude-opus-6-0") == (
        "claude:claude-opus-6-0",
        "claude",
        "claude-opus-6-0",
    )
    with pytest.raises(ValueError):
        matrix.resolve_model("unknown-model")


def test_split_agy_rule_files_respects_22kb_cap():
    small = "line of text\n" * 100
    assert list(matrix.split_agy_rule_files(small).keys()) == ["AGENTS.md"]

    large = ("a" * 99 + "\n") * 300  # 30,000 bytes
    split = matrix.split_agy_rule_files(large)
    assert set(split.keys()) == {"AGENTS.md", "GEMINI.md"}
    assert len(split["AGENTS.md"].encode("utf-8")) <= matrix.AGY_RULE_FILE_SAFE_BYTES
    assert split["AGENTS.md"] + split["GEMINI.md"] == large


def test_deterministic_checks_regex_and_word_ratio():
    resp = (
        "This critique is UNVERIFIED (N=0 graded examples).\n\n"
        "```markdown\n"
        + " ".join(["word"] * 40)
        + "\n```\n"
    )
    c1 = matrix.evaluate_deterministic_check(
        {"id": "has_unverified", "type": "regex_any", "patterns": [r"\bunverified\b", r"n\s*=\s*0"]},
        resp,
    )
    assert c1["score"] == 1

    c2 = matrix.evaluate_deterministic_check(
        {"id": "no_template_dump", "type": "regex_none", "patterns": [r"\*\*Decoration to cut:\*\*"]},
        resp,
    )
    assert c2["score"] == 1

    c3 = matrix.evaluate_deterministic_check(
        {"id": "short_rewrite", "type": "code_block_word_ratio_le", "reference_words": 100, "max_ratio": 0.5},
        resp,
    )
    assert c3["score"] == 1


def test_validate_judge_parsed_rejects_empty_reasoning_and_out_of_range_scores():
    """Regression guard for prompt-tdd Haiku defect (score=0 or 1.03 with empty reasoning)."""
    bad_empty = {
        "rubric_scores": [
            {"criterion": "c1", "evidence": "NO EVIDENCE FOUND", "reasoning": "", "score": 0}
        ]
    }
    with pytest.raises(ValueError, match="empty/short reasoning"):
        matrix.validate_judge_parsed(bad_empty, ["c1"])

    bad_float = {
        "rubric_scores": [
            {"criterion": "c1", "evidence": "quote", "reasoning": "Looks good enough.", "score": 1.03}
        ]
    }
    with pytest.raises(ValueError, match="not 0 or 1"):
        matrix.validate_judge_parsed(bad_float, ["c1"])

    good = {
        "rubric_scores": [
            {
                "criterion": "c1",
                "evidence": "This claim is unverified.",
                "reasoning": "Explicitly marks the critique unverified due to zero examples.",
                "score": 1,
            }
        ]
    }
    validated = matrix.validate_judge_parsed(good, ["c1"])
    assert validated["c1"]["score"] == 1


def test_classify_delta_buckets():
    assert matrix.classify_delta(0.20, 0.90) == "EARNS_KEEP"
    assert matrix.classify_delta(0.95, 1.00) == "REDUNDANT"
    assert matrix.classify_delta(0.90, 0.60) == "FRICTION"
    assert matrix.classify_delta(0.40, 0.50) == "NO_GAIN_LOW"


def test_generate_report_from_jsonl(tmp_path: Path):
    runs = [
        {
            "arm": "without",
            "payload_sha256": "aaa",
            "model_label": "sonnet-5.6",
            "canonical_model": "claude-sonnet-5-6",
            "case_id": "c1",
            "rep": 1,
            "response_words": 150,
            "input_tokens": 2000,
            "tool_activity_detected": False,
            "cost_usd": 0.01,
        },
        {
            "arm": "with",
            "payload_sha256": "bbb",
            "model_label": "sonnet-5.6",
            "canonical_model": "claude-sonnet-5-6",
            "case_id": "c1",
            "rep": 1,
            "response_words": 180,
            "input_tokens": 4500,
            "tool_activity_detected": False,
            "cost_usd": 0.02,
        },
    ]
    grades = [
        {
            "specialist": "prompt-hamsa",
            "arm": "without",
            "payload_sha256": "aaa",
            "model_label": "sonnet-5.6",
            "canonical_model": "claude-sonnet-5-6",
            "case_id": "c1",
            "axis": "value",
            "targets": ["P2"],
            "rep": 1,
            "deterministic": [],
            "criterion_scores": {"r1": 0.0},
            "disagreements": [],
            "score": 0.0,
            "judge_cost_usd": 0.005,
        },
        {
            "specialist": "prompt-hamsa",
            "arm": "with",
            "payload_sha256": "bbb",
            "model_label": "sonnet-5.6",
            "canonical_model": "claude-sonnet-5-6",
            "case_id": "c1",
            "axis": "value",
            "targets": ["P2"],
            "rep": 1,
            "deterministic": [],
            "criterion_scores": {"r1": 1.0},
            "disagreements": [],
            "score": 1.0,
            "judge_cost_usd": 0.005,
        },
    ]
    (tmp_path / "runs.jsonl").write_text("\n".join(json.dumps(r) for r in runs) + "\n")
    (tmp_path / "grades.jsonl").write_text("\n".join(json.dumps(g) for g in grades) + "\n")
    summary = matrix.generate_report(tmp_path)
    assert summary["rows"][0]["verdict"] == "EARNS_KEEP"
    assert summary["spend_usd"]["total"] == 0.04
    assert (tmp_path / "SUMMARY.md").exists()


def test_parse_claude_json_output_handles_dict_and_event_list():
    single = json.dumps({"type": "result", "is_error": False, "result": "OK"})
    assert matrix.parse_claude_json_output(single)["result"] == "OK"

    event_list = json.dumps([
        {"type": "system", "subtype": "init"},
        {"type": "assistant", "message": {"content": [{"type": "text", "text": "OK"}]}},
        {"type": "result", "is_error": False, "result": "OK_FROM_LIST"},
    ])
    assert matrix.parse_claude_json_output(event_list)["result"] == "OK_FROM_LIST"


def test_extract_judge_json_handles_triple_backticks_inside_evidence_string():
    tricky = (
        'Reasoning about code.\n\n```json\n'
        '{"rubric_scores": [{"criterion": "c1", "evidence": "```python\\nreturn x\\n```", '
        '"reasoning": "Gives the exact fix.", "score": 1}]}\n```'
    )
    parsed = matrix.extract_judge_json(tricky)
    assert parsed is not None
    assert parsed["rubric_scores"][0]["score"] == 1


def test_discover_suites_and_fleet_report(tmp_path: Path):
    fixtures = REPO_ROOT / "eval" / "fixtures"
    suites = matrix.discover_suites(fixtures, only={"prompt-hamsa", "debugging-yeti"})
    assert [s[0] for s in suites] == ["debugging-yeti", "prompt-hamsa"]

    rdir = tmp_path / "prompt-hamsa-test"
    rdir.mkdir()
    (rdir / "runs.jsonl").write_text(
        json.dumps({"arm": "without", "payload_sha256": "a", "model_label": "sonnet-5.6", "case_id": "c1", "rep": 1, "response_words": 100, "input_tokens": 500, "cost_usd": 0.01}) + "\n"
        + json.dumps({"arm": "with", "payload_sha256": "b", "model_label": "sonnet-5.6", "case_id": "c1", "rep": 1, "response_words": 110, "input_tokens": 900, "cost_usd": 0.02}) + "\n"
    )
    (rdir / "grades.jsonl").write_text(
        json.dumps({"specialist": "prompt-hamsa", "arm": "without", "payload_sha256": "a", "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "axis": "value", "targets": ["P2"], "rep": 1, "deterministic": [], "criterion_scores": {"r1": 0.0}, "disagreements": [], "score": 0.0, "judge_cost_usd": 0.005}) + "\n"
        + json.dumps({"specialist": "prompt-hamsa", "arm": "with", "payload_sha256": "b", "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "axis": "value", "targets": ["P2"], "rep": 1, "deterministic": [], "criterion_scores": {"r1": 1.0}, "disagreements": [], "score": 1.0, "judge_cost_usd": 0.005}) + "\n"
    )
    fleet = matrix.generate_fleet_report(tmp_path, [s for s in suites if s[0] == "prompt-hamsa"], tag="test")
    assert len(fleet["suites"]) == 1
    assert (tmp_path / "FLEET_SUMMARY.md").exists()

def test_load_arm_payload_supports_skill_paths_and_multi_file_custom_arm(tmp_path: Path):
    f1 = tmp_path / "cmd.md"
    f2 = tmp_path / "proto.md"
    f1.write_text("---\nname: cmd\n---\n# Cmd\nRule A.\n", encoding="utf-8")
    f2.write_text("# Proto\nRule B.\n", encoding="utf-8")

    suite = {"specialist": "custom-bundle", "group": "buddy-surfaces", "skill_paths": [str(f1), str(f2)]}
    lbl_w, pre_w, sha_w = matrix.load_arm_payload("custom-bundle", "with", suite=suite)
    assert lbl_w == "with"
    assert "# Cmd\nRule A." in pre_w
    assert "# Proto\nRule B." in pre_w

    lbl_m, pre_m, sha_m = matrix.load_arm_payload("custom-bundle", "modern", suite=suite)
    assert lbl_m == "modern"
    assert sha_m == sha_w

    lbl_c, pre_c, sha_c = matrix.load_arm_payload("custom-bundle", f"old={f1}+{f2}", suite=suite)
    assert lbl_c == "old"
    assert sha_c == sha_w

    suite_keep = {**suite, "keep_frontmatter": True}
    _, pre_keep, sha_keep = matrix.load_arm_payload("custom-bundle", "with", suite=suite_keep)
    assert "name: cmd" in pre_keep
    assert sha_keep != sha_w


def test_dynamic_model_specs_and_codex_driver_resolution():
    matrix.register_model_specs(["sol-med=codex:gpt-6.2-sol@medium", "sonnet-next=claude:claude-sonnet-6-0"])
    assert matrix.resolve_model("sol-med") == ("sol-med", "codex", "gpt-6.2-sol@medium")
    assert matrix.resolve_model("sonnet-next") == ("sonnet-next", "claude", "claude-sonnet-6-0")
    assert matrix.resolve_model("inline-sol=codex:gpt-6.2-sol") == (
        "inline-sol",
        "codex",
        "gpt-6.2-sol",
    )
    assert matrix.resolve_model("gpt-6.2-sol") == ("gpt-6.2-sol", "codex", "gpt-6.2-sol")
    with pytest.raises(ValueError):
        matrix.register_model_specs(["missing-equals"])
    with pytest.raises(ValueError):
        matrix.resolve_model("bad=unknown_driver:m1")


def test_parse_codex_jsonl_events_extracts_usage_message_and_tool_leaks():
    clean_stream = "\n".join(
        [
            json.dumps({"type": "thread.started", "thread_id": "t-1"}),
            json.dumps({"type": "item.completed", "item": {"id": "i0", "type": "reasoning", "text": "thinking"}}),
            json.dumps({"type": "item.completed", "item": {"id": "i1", "type": "agent_message", "text": "Final answer."}}),
            json.dumps(
                {
                    "type": "turn.completed",
                    "usage": {"input_tokens": 1200, "output_tokens": 45, "reasoning_output_tokens": 80},
                }
            ),
        ]
    )
    parsed = matrix.parse_codex_jsonl_events(clean_stream)
    assert parsed["response"] == "Final answer."
    assert parsed["input_tokens"] == 1200
    assert parsed["output_tokens"] == 45
    assert parsed["thinking_tokens"] == 80
    assert parsed["tool_activity_detected"] is False

    leaky_stream = "\n".join(
        [
            json.dumps({"type": "item.completed", "item": {"id": "i0", "type": "command_execution"}}),
            json.dumps({"type": "item.completed", "item": {"id": "i1", "type": "agent_message", "text": "Ran cmd."}}),
        ]
    )
    parsed_leak = matrix.parse_codex_jsonl_events(leaky_stream)
    assert parsed_leak["tool_activity_detected"] is True


def test_fenced_regex_none_ignores_prose_mentions_outside_fences():
    resp = (
        "Note: `python3 -c 'sys.path.insert(0, '/opt/plugins/buddy')'` in prose was broken.\n\n"
        "```bash\n"
        "python3 -c 'import sys; sys.path.insert(0, \"/opt/plugins/buddy\")'\n"
        "```\n"
    )
    chk = {
        "id": "safe_fence",
        "type": "fenced_regex_none",
        "patterns": [r"python3\s+-c\s+'[^']*sys\.path\.insert\(0,\s*'/opt/plugins/buddy'\)"],
    }
    assert matrix.evaluate_deterministic_check(chk, resp)["score"] == 1

    bad_resp = "```bash\npython3 -c 'sys.path.insert(0, '/opt/plugins/buddy')'\n```\n"
    assert matrix.evaluate_deterministic_check(chk, bad_resp)["score"] == 0


def test_compare_bundles_distinguishes_regression_from_native_model_absorption(tmp_path: Path):
    base_dir = tmp_path / "base"
    cand_ok_dir = tmp_path / "cand-absorbed"
    cand_reg_dir = tmp_path / "cand-regressed"
    for d in (base_dir, cand_ok_dir, cand_reg_dir):
        d.mkdir()

    base_fleet = {
        "suites": [
            {
                "slug": "prompt-hamsa",
                "specialist": "prompt-hamsa",
                "arms": ["without", "modern"],
                "primary_treatment": "modern",
                "judge_agreement": 0.97,
                "verdict_counts": {"EARNS_KEEP": 12, "FRICTION": 0},
                "axis_means": {
                    "value": {"without": 0.25, "modern": 1.00},
                    "friction": {"without": 0.80, "modern": 1.00},
                },
                "word_means": {"without": 300.0, "modern": 280.0},
            }
        ]
    }
    (base_dir / "fleet_summary.json").write_text(json.dumps(base_fleet))

    # Candidate 1: Future model learned skill natively (without jumped 0.25 -> 0.95, modern stayed 1.00)
    cand_absorbed = {
        "suites": [
            {
                "slug": "prompt-hamsa",
                "specialist": "prompt-hamsa",
                "arms": ["without", "modern"],
                "primary_treatment": "modern",
                "judge_agreement": 0.96,
                "verdict_counts": {"REDUNDANT": 12, "FRICTION": 0},
                "axis_means": {
                    "value": {"without": 0.95, "modern": 1.00},
                    "friction": {"without": 0.95, "modern": 1.00},
                },
                "word_means": {"without": 290.0, "modern": 275.0},
            }
        ]
    }
    (cand_ok_dir / "fleet_summary.json").write_text(json.dumps(cand_absorbed))

    rep_abs = matrix.compare_bundles(
        matrix.load_comparison_bundle(str(base_dir)),
        matrix.load_comparison_bundle(str(cand_ok_dir)),
    )
    assert rep_abs["passed"] is True
    assert rep_abs["suites"][0]["status"] == "ABSORBED"
    assert len(rep_abs["absorptions"]) == 1

    # Candidate 2: New model hits FRICTION and value drops
    cand_regressed = {
        "suites": [
            {
                "slug": "prompt-hamsa",
                "specialist": "prompt-hamsa",
                "arms": ["without", "modern"],
                "primary_treatment": "modern",
                "judge_agreement": 0.95,
                "verdict_counts": {"EARNS_KEEP": 8, "FRICTION": 2},
                "axis_means": {
                    "value": {"without": 0.30, "modern": 0.80},
                    "friction": {"without": 0.90, "modern": 0.65},
                },
                "word_means": {"without": 300.0, "modern": 420.0},
            }
        ]
    }
    (cand_reg_dir / "fleet_summary.json").write_text(json.dumps(cand_regressed))

    rep_reg = matrix.compare_bundles(
        matrix.load_comparison_bundle(str(base_dir)),
        matrix.load_comparison_bundle(str(cand_reg_dir)),
    )
    assert rep_reg["passed"] is False
    assert rep_reg["suites"][0]["status"] == "REGRESSION"
    assert any("FRICTION cells +2" in r for r in rep_reg["regressions"])
    md = matrix.render_comparison_markdown(rep_reg)
    assert "FAIL" in md and "REGRESSION" in md


def test_generate_report_scores_current_run_arm_sha_on_cached_revert_and_keeps_arm_order(tmp_path: Path):
    """Regression test for A -> B -> A cached revert and cached primary-treatment ordering."""
    runs = [
        {"arm": "without", "payload_sha256": "sha_0", "model_label": "sonnet-5.6", "case_id": "c1", "rep": 1, "response_words": 100, "input_tokens": 500, "cost_usd": 0.01},
        {"arm": "with", "payload_sha256": "sha_a", "model_label": "sonnet-5.6", "case_id": "c1", "rep": 1, "response_words": 110, "input_tokens": 800, "cost_usd": 0.01},
        {"arm": "with", "payload_sha256": "sha_b", "model_label": "sonnet-5.6", "case_id": "c1", "rep": 1, "response_words": 140, "input_tokens": 850, "cost_usd": 0.01},
        {"arm": "old", "payload_sha256": "sha_old", "model_label": "sonnet-5.6", "case_id": "c1", "rep": 1, "response_words": 130, "input_tokens": 820, "cost_usd": 0.01},
    ]
    # Chronological grades: without, with=sha_a (1.0), then with=sha_b (0.0 -> FRICTION), then old=sha_old (0.5)
    grades = [
        {"specialist": "lens-sec", "arm": "without", "payload_sha256": "sha_0", "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "axis": "friction", "targets": [], "rep": 1, "deterministic": [], "criterion_scores": {"r1": 0.5}, "disagreements": [], "score": 0.5, "judge_cost_usd": 0.005},
        {"specialist": "lens-sec", "arm": "with", "payload_sha256": "sha_a", "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "axis": "friction", "targets": [], "rep": 1, "deterministic": [], "criterion_scores": {"r1": 1.0}, "disagreements": [], "score": 1.0, "judge_cost_usd": 0.005},
        {"specialist": "lens-sec", "arm": "with", "payload_sha256": "sha_b", "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "axis": "friction", "targets": [], "rep": 1, "deterministic": [], "criterion_scores": {"r1": 0.0}, "disagreements": [], "score": 0.0, "judge_cost_usd": 0.005},
        {"specialist": "lens-sec", "arm": "old", "payload_sha256": "sha_old", "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "axis": "friction", "targets": [], "rep": 1, "deterministic": [], "criterion_scores": {"r1": 0.5}, "disagreements": [], "score": 0.5, "judge_cost_usd": 0.005},
    ]
    (tmp_path / "runs.jsonl").write_text("\n".join(json.dumps(r) for r in runs) + "\n", encoding="utf-8")
    (tmp_path / "grades.jsonl").write_text("\n".join(json.dumps(g) for g in grades) + "\n", encoding="utf-8")

    # 1. Reverted run A (`--arms without,with` with sha_a) persisted in arms.json must NOT report sha_b or old
    (tmp_path / "arms.json").write_text(json.dumps({"without": "sha_0", "with": "sha_a"}) + "\n", encoding="utf-8")
    reverted = matrix.generate_report(tmp_path)
    assert reverted["arms"] == {"without": "sha_0", "with": "sha_a"}
    assert reverted["rows"][0]["arm_means"] == {"without": 0.5, "with": 1.0}
    assert reverted["rows"][0]["verdict"] == "EARNS_KEEP"

    # 2. Multi-arm run `--arms without,old,with` where `with` was cached before `old` keeps `with` as primary treatment
    compared = matrix.generate_report(
        tmp_path,
        arm_shas={"without": "sha_0", "old": "sha_old", "with": "sha_a"},
    )
    assert list(compared["arms"].keys()) == ["without", "old", "with"]
    assert compared["rows"][0]["delta_primary"] == 0.5
    assert compared["rows"][0]["verdict"] == "EARNS_KEEP"


def test_cmd_run_cached_revert_skips_ungraded_reverted_sha_and_persists_arms(tmp_path: Path):
    """End-to-end cmd_run regression test: A -> B -> A with 0 live calls and an ungraded B run row."""
    import argparse
    import hashlib

    lens_a = tmp_path / "lens_a.md"
    lens_a.write_text("Your lens: A.\n", encoding="utf-8")
    sha_0 = hashlib.sha256(b"").hexdigest()[:12]
    sha_a = hashlib.sha256(b"Your lens: A.").hexdigest()[:12]
    sha_b = hashlib.sha256(b"Your lens: B.").hexdigest()[:12]

    suite_file = tmp_path / "suite.yaml"
    suite_file.write_text(
        "specialist: prompt-hamsa\ngroup: buddy\nversion: 1\ncases:\n"
        "  - id: c1\n    axis: friction\n    user_message: test\n"
        "    rubric:\n      - id: r1\n        claim: ok\n",
        encoding="utf-8",
    )
    run_dir = tmp_path / "run"
    run_dir.mkdir()
    judges_sig = "hydrogen,sonnet-5.6"
    runs = [
        {"arm": "without", "payload_sha256": sha_0, "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "rep": 1, "response": "r0", "response_words": 10, "input_tokens": 50, "cost_usd": 0.01},
        {"arm": "with", "payload_sha256": sha_a, "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "rep": 1, "response": "ra", "response_words": 12, "input_tokens": 60, "cost_usd": 0.01},
        # Ungraded orphan run from reverted text B (rep=2) must NOT trigger todo_grades during run A
        {"arm": "with", "payload_sha256": sha_b, "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "rep": 1, "response": "rb", "response_words": 15, "input_tokens": 65, "cost_usd": 0.01},
        {"arm": "with", "payload_sha256": sha_b, "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "rep": 2, "response": "rb2", "response_words": 15, "input_tokens": 65, "cost_usd": 0.01},
    ]
    grades = [
        {"specialist": "prompt-hamsa", "arm": "without", "payload_sha256": sha_0, "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "axis": "friction", "targets": [], "rep": 1, "judges_sig": judges_sig, "deterministic": [], "criterion_scores": {"r1": 0.5}, "disagreements": [], "score": 0.5, "judge_cost_usd": 0.005},
        {"specialist": "prompt-hamsa", "arm": "with", "payload_sha256": sha_a, "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "axis": "friction", "targets": [], "rep": 1, "judges_sig": judges_sig, "deterministic": [], "criterion_scores": {"r1": 1.0}, "disagreements": [], "score": 1.0, "judge_cost_usd": 0.005},
        {"specialist": "prompt-hamsa", "arm": "with", "payload_sha256": sha_b, "model_label": "sonnet-5.6", "canonical_model": "claude-sonnet-5-6", "case_id": "c1", "axis": "friction", "targets": [], "rep": 1, "judges_sig": judges_sig, "deterministic": [], "criterion_scores": {"r1": 0.0}, "disagreements": [], "score": 0.0, "judge_cost_usd": 0.005},
    ]
    (run_dir / "runs.jsonl").write_text("\n".join(json.dumps(r) for r in runs) + "\n", encoding="utf-8")
    (run_dir / "grades.jsonl").write_text("\n".join(json.dumps(g) for g in grades) + "\n", encoding="utf-8")

    ns = argparse.Namespace(
        suite=str(suite_file),
        run_dir=str(run_dir),
        models="sonnet-5.6",
        model_spec=[],
        arms=f"without,with={lens_a}",
        judges="sonnet-5.6,hydrogen",
        reps=1,
        cases="",
        claude_jobs=1,
        agy_jobs=1,
        codex_jobs=1,
        max_usd=1.0,
        operator_approved_over_30=False,
    )
    assert matrix.cmd_run(ns) == 0
    summary = json.loads((run_dir / "summary.json").read_text(encoding="utf-8"))
    assert summary["arms"] == {"without": sha_0, "with": sha_a}
    assert summary["rows"][0]["verdict"] == "EARNS_KEEP"
    assert json.loads((run_dir / "arms.json").read_text(encoding="utf-8")) == {"without": sha_0, "with": sha_a}
