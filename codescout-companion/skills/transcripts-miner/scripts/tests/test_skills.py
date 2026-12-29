"""Tests for `skills.py`: skill loads by the tool and by slash command."""
from test_tx import home, row, said, use  # noqa: F401  (test_tx puts the scripts folder on sys.path)

import skills

ARGS = ["--since", "2026-12-01", "--all-projects"]


def slash(uuid, name):
    return row(uuid, "user", {"content": f"<command-message>x</command-message>\n<command-name>{name}</command-name>"})


def test_tool_and_slash_loads_are_counted_apart(home, capsys):
    home.write("a", "s1", [
        said("u1", "m1", [use("t1", "Skill", skill="p:recon"), use("t2", "Skill", skill="p:recon", args="x"), use("t3", "Bash", skill="no")]),
        slash("u2", "/clear"), slash("u3", "/p:recon"), row("u4", "user", {"content": "plain text"}),
    ])
    assert skills.main(ARGS) == 0
    assert capsys.readouterr().out.splitlines()[1:] == ["2 p:recon tool", "1 clear slash", "1 p:recon slash"]


def test_top_says_how_many_rows_it_left_out(home, capsys):
    home.write("a", "s1", [said("u1", "m1", [use("t1", "Skill", skill="a"), use("t2", "Skill", skill="b")])])
    assert skills.main([*ARGS, "--top", "1"]) == 0
    assert capsys.readouterr().out.splitlines()[1:] == ["1 a tool", "(1 more rows: --top 2)"]


def test_nothing_found_says_so(home, capsys):
    assert skills.main(ARGS) == 0
    out = capsys.readouterr().out.splitlines()
    assert out[0].startswith("scope: ") and out[1].startswith("0 skill loads")
