# Reconnaissance — routing a tool friction to the scratch box

> **Load when:** a gap you found cost you calls on a codescout tool, a hook or a box
> verb, and you must decide where to write it. The routing rule itself stays in
> `SKILL.md` § Phase 3 — only the details live here.
>
> Source: `docs/superpowers/specs/2026-12-14-scratch-plan-residual-frictions-design.md`
> in the codescout repo (decisions D1–D3, operator ruling `F-5` Option A).

---

## The rule

| the gap is… | it goes to |
|---|---|
| plan drift: a plan, doc or memory says one thing and the code holds another | a `friction` entry in the recon box |
| a win: a pattern that prevented worse | a `win` entry in the recon box |
| a tool friction: a codescout tool, a hook or a box verb cost you calls | a `friction` entry in this session's scratch box |

Do not write a recon-box entry for a finding that you filed in the scratch box. If the friction also
made the plan wrong, file the scratch friction first and cite its key as `[[<entry key>]]` in the
recon-box entry.

## The command

```bash
codescout box scratch add --kind friction --title "<one line>" --text body - <<'EOF'
**Tool:** <tool, hook or box verb>

**What happened:** <the call, the output or refusal, and the turns it cost>
EOF
```

- `--kind friction` and `--title` are required; `--text body -` reads the body from stdin.
- The scratch box lives outside git (`codescout box scratch`), creates itself on the first `add`,
  and works directly inside a linked git worktree without `--project <main>`.
- In repositories whose `frictions` box ships `recent`, run `codescout box frictions recent` first to
  inspect the failed calls of your session; it files nothing.
- A duplicate live title in the scratch box is refused (`NOT DONE — <reason>`, exit 2).

## Promotion

An open `friction` entry in a stopped session's scratch box is promoted automatically by the next
`codescout box` root view in the main checkout (an hour after the session's last write) to the
repository's `frictions` target (`[roles] frictions = "<box>/<collection>"` in `.codescout/box/roles.toml`,
such as `quality/frictions`, or a collection named `frictions`). You can also promote one immediately
from the main checkout with `codescout box scratch promote <entry>` (or `--to <box>/<collection>`).

When a repository has no `frictions` target, `scratch add --kind friction` notes that in one line and
keeps the entry in the scratch box (kept for 14 days after the session stops) until promoted with
`--to <box>/<collection>`.
