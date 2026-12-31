#!/usr/bin/env bash
# Test matrix for door-shell-guard.mjs.
#
# The hook repeats, for the native Bash tool, the test that codescout's run_command gate
# makes (`door_shell_hazard` in codescout's src/util/path_security.rs, step 2.6b in
# src/tools/run_command/inner.rs): refuse a `codescout call` / `codescout box` command
# line whose text the shell would expand before codescout reads it.
#
# The 93 rows of rows_json and the 26 rows of doc_rows_json below are the table of the door gate,
# which the Rust unit test `door_shell_hazard_table` also holds (the doc rows are its
# `codescout doc create|update` rows). The two repositories cannot share a file, so the table is
# repeated (the JS string escapes \n \" \\ mean what the Rust ones do).

set -uo pipefail

HOOK="${DOOR_SHELL_GUARD_HOOK:-$(cd "$(dirname "$0")" && pwd)/door-shell-guard.mjs}"

PASS=0
FAIL=0

# One JSON array of {name, cmd, want}; want is none | heredoc | json | body.
rows_json() {
    node --input-type=module -e '
const rows = [
  ["quoted heredoc delimiter is safe",
   "codescout call doc \x27{\"action\":\"update\",\"id\":\"x\"}\x27 --text body - <<\x27EOF\x27\nC:\\temp `x` $HOME\nEOF", "none"],
  ["bare <<EOF",
   "codescout call doc \x27{\"action\":\"update\",\"id\":\"x\"}\x27 --text body - <<EOF\nbody\nEOF", "none"],
  ["bare <<-END",
   "codescout call doc \x27{\"action\":\"update\",\"id\":\"x\"}\x27 --text body - <<-END\nbody\nEND", "none"],
  ["cat <<EOF piped into call",
   "cat <<EOF | codescout call doc -\n{}\nEOF", "none"],
  ["heredoc into a file, then a call on a later line",
   "cat > d.md <<EOF\nx\nEOF\ncodescout call doc \x27{\"action\":\"update\",\"id\":\"x\"}\x27 --text body d.md", "none"],
  ["double-quoted JSON with a backtick",
   "codescout call doc \"{\\\"action\\\":\\\"create\\\",\\\"body\\\":\\\"run `ls`\\\"}\"", "json"],
  ["double-quoted JSON with $",
   "codescout call doc \"{\\\"action\\\":\\\"create\\\",\\\"body\\\":\\\"$HOME\\\"}\"", "json"],
  ["double-quoted --project $PWD is not JSON",
   "codescout call doc \x27{\"action\":\"find\"}\x27 --project \"$PWD\"", "none"],
  ["box verb with a bare heredoc",
   "codescout box horizon add \x27{\"title\":\"x\"}\x27 --text body - <<EOF\nb\nEOF", "none"],
  ["path-prefixed binary",
   "./target/debug/codescout call doc - <<EOF\n{}\nEOF", "none"],
  ["<<EOF inside single quotes",
   "codescout call doc \x27{\"body\":\"write <<EOF here\"}\x27", "none"],
  ["a mention in a heredoc body is not a door call",
   "git commit -F - <<EOF\nmentions codescout call doc\nEOF", "none"],
  ["no door call at all",
   "cat <<EOF > notes.md\nx\nEOF", "none"],
  ["backslash-escaped delimiter",
   "codescout call doc <<\\EOF\n{}\nEOF", "none"],
  ["here-string takes no body",
   "codescout call doc \x27{}\x27 <<< x", "none"],
  ["double-quoted delimiter is safe",
   "codescout call doc - <<\"EOF\"\n{}\nEOF", "none"],
  ["the words inside a quoted echo are not an invocation",
   "echo \"see codescout box docs\"; cat <<EOF >f\nx\nEOF", "none"],
  ["a body line that ends in a backslash before the terminator",
   "codescout call doc - <<EOF\nfoo \\\nEOF\n`date`\nEOF", "heredoc"],
  ["the same with <<-",
   "codescout call doc - <<-EOF\nfoo \\\nEOF\n`date`\nEOF", "heredoc"],
  ["$, backslash-newline, then ( in a body",
   "codescout call doc - <<EOF\n$\\\n(date)\nEOF", "heredoc"],
  ["the same in a JSON word",
   "codescout call doc \"{$\\\n(date)}\"", "json"],
  ["a known name followed by backslash-newline",
   "K=1; codescout call doc - <<EOF\n$K\\\nB\nEOF", "heredoc"],
  ["an opener line left open by $(",
   "codescout box b add --text body - <<EOF --title $(echo a\nEOF\n)\n`date`\nEOF", "heredoc"],
  ["<<=A is an opener",
   "cat <<=A - <<EOF | codescout call doc -\nEOF\n=A\n`date`\nEOF", "heredoc"],
  ["a quoted opener continued, then a bare one",
   "cat <<\\A \\\n - <<EOF | codescout call doc -\nx\nA\n`date`\nEOF", "heredoc"],
  ["an indented EOF does not end the body",
   "codescout call doc - <<EOF\n    EOF\n`date`\nEOF", "heredoc"],
  ["EOF with a trailing space does not end the body",
   "codescout call doc - <<EOF\nEOF \n$(date)\nEOF", "heredoc"],
  ["a delimiter with a dash",
   "codescout call doc - <<EOF-1\nEOF\n$(date)\nEOF-1", "heredoc"],
  ["quotes nested in ${K:+} in a JSON word",
   "K=1; codescout call doc \"{\\\"a\\\":\\\"${K:+\" `date` \"}\\\"}\"", "json"],
  ["an opener line that leaves a quote open",
   "codescout box b add --text body - <<EOF --title \"a\nEOF\nb\"\n$(date)\nEOF", "heredoc"],
  ["a carriage return in the delimiter",
   "codescout call doc - <<EOF\r\nEOF\n$(date)\nEOF\r\n", "heredoc"],
  ["$[ ] arithmetic",
   "codescout call doc - <<EOF\n$[1+1]\nEOF", "heredoc"],
  ["a delimiter that is a digit",
   "cat <<1 | codescout call doc -\n`date`\n1\ncat <<EOF\nx\nEOF", "heredoc"],
  ["<< and the delimiter after a backslash-newline",
   "codescout call doc - <<\\\nEOF\n`date`\nEOF", "heredoc"],
  ["a name set only in a comment",
   "# K=1\ncodescout call doc - <<EOF\n$K\nEOF", "heredoc"],
  ["a name set only as an argument",
   "echo K=1; codescout call doc - <<EOF\n$K\nEOF", "heredoc"],
  ["a name set only as an option value",
   "awk -v K=3 x; codescout call doc - <<EOF\n$K\nEOF", "heredoc"],
  ["read only as an argument",
   "echo read K; codescout call doc - <<EOF\n$K\nEOF", "heredoc"],
  ["a name set only in the body",
   "codescout call doc - <<EOF\nK=1\necho $K\nEOF", "heredoc"],
  ["a body with nothing to expand",
   "codescout call doc - <<EOF\nbody\nEOF", "none"],
  ["a known name and escaped backticks",
   "K=x; codescout box b close $K done --text reason - <<EOF\n$K \\`a\\`\nEOF", "none"],
  ["a name set by $(\u2026) before the heredoc, and a lone $",
   "S=$(git rev-parse HEAD)\ncodescout box b edit --text body - <<EOF\nat $S, 5 $ each\nEOF", "none"],
  ["a known name in a JSON word",
   "ID=x; codescout call doc \"{\\\"id\\\":\\\"$ID\\\"}\"", "none"],
  ["the name of a for loop, after do",
   "for f in a b; do codescout call doc \"{\\\"id\\\":\\\"$f\\\"}\"; done", "none"],
  ["known name and a raw backtick",
   "K=x; codescout box b close $K done --text reason - <<EOF\n$K `q`\nEOF", "heredoc"],
  ["a name set only after the heredoc",
   "codescout call doc - <<EOF\n$K\nEOF\nK=x", "heredoc"],
  ["a name set only inside a quoted echo",
   "echo \"set K=1\"; codescout call doc - <<EOF\n$K\nEOF", "heredoc"],
  ["command substitution in the body",
   "codescout call doc - <<EOF\n$(git rev-parse HEAD)\nEOF", "heredoc"],
  ["a positional parameter in the body",
   "codescout call doc - <<EOF\ncost $5\nEOF", "heredoc"],
  ["a lone $ in the body",
   "codescout call doc - <<EOF\n5 $ each\nEOF", "none"],
  ["a literal $ does not skip the backtick after it",
   "codescout call doc - <<EOF\na $`date`\nEOF", "heredoc"],
  ["$@ in the body",
   "codescout call doc - <<EOF\na $@\nEOF", "heredoc"],
  ["$* in the body",
   "codescout call doc - <<EOF\na $*\nEOF", "heredoc"],
  ["$# in the body",
   "codescout call doc - <<EOF\na $#\nEOF", "heredoc"],
  ["$? in the body",
   "codescout call doc - <<EOF\na $?\nEOF", "heredoc"],
  ["$$ in the body",
   "codescout call doc - <<EOF\na $$\nEOF", "heredoc"],
  ["$! in the body",
   "codescout call doc - <<EOF\na $!\nEOF", "heredoc"],
  ["$- in the body",
   "codescout call doc - <<EOF\na $-\nEOF", "heredoc"],
  ["${K} with K set",
   "K=1; codescout call doc - <<EOF\n${K}\nEOF", "none"],
  ["${K:-$(date)} with K set",
   "K=1; codescout call doc - <<EOF\n${K:-$(date)}\nEOF", "heredoc"],
  ["${K:-x} with K set",
   "K=1; codescout call doc - <<EOF\n${K:-x}\nEOF", "heredoc"],
  ["${K} followed by backslash-newline",
   "K=1; codescout call doc - <<EOF\n${K}\\\nB\nEOF", "heredoc"],
  ["arithmetic in the body",
   "codescout call doc - <<EOF\n$((1+1))\nEOF", "heredoc"],
  ["names set after then, else, export and local",
   "if true; then A=1; else B=2; fi; export C=3; f() { local D=4; codescout call doc \"{$A $B $C $D}\"; }", "none"],
  ["read and += set a name",
   "read -r g h; i+=1; codescout call doc - <<EOF\n$g $h $i\nEOF", "none"],
  ["a literal $ before one backtick",
   "codescout call doc - <<EOF\n5 $`\nEOF", "heredoc"],
  ["a name set after quoted heredocs",
   "cat <<\x27A\x27\nx\nA\ncat <<\"B\"\ny\nB\ncat <<\\C\nz\nC\nK=1; codescout call doc - <<EOF\n$K\nEOF", "none"],
  ["an opener split by backslash-newline, before a JSON word with a known name",
   "K=1\ncodescout call doc - <\\\n<EOF\n`date`\nEOF\ncodescout call doc \"{$K}\"", "heredoc"],
  ["IFS= read at the start sets a name",
   "IFS= read -r line <f; codescout call doc \"{$line}\"", "none"],
  ["while IFS= read sets a name",
   "while IFS= read -r line; do codescout call doc \"{$line}\"; done <f", "none"],
  ["read takes names from its own line only",
   "read a\nK b; codescout call doc - <<EOF\n$K\nEOF", "heredoc"],
  ["a name set after a quoted mention of an opener",
   "codescout box b add --title \x27about <<X\x27; K=1; codescout call doc - <<EOF\n$K\nEOF", "heredoc"],
  ["a later $(\u2026) keeps the refusal",
   "codescout call doc - <<-EOF\n\tb\n\tEOF\necho `date`", "heredoc"],
  ["a tab-indented EOF does not end a << body",
   "codescout call doc - <<EOF\n\tEOF\n$(date)\nEOF", "heredoc"],
  ["a space-indented EOF does not end a <<- body",
   "codescout call doc - <<-EOF\n  EOF\n$(date)\nEOF", "heredoc"],
  ["a live heredoc of another command, then a box verb",
   "git commit -F - <<EOF\nrun `date`\nEOF\ncodescout box list", "heredoc"],
  ["<<\\A and a bare opener on one line",
   "cat <<\\A <<EOF | codescout call doc -\na\nA\n$(date)\nEOF", "heredoc"],
  ["a pipe at the end of the opener line",
   "cat <<EOF |\n$(date)\nEOF\ncodescout call doc -", "heredoc"],
  ["a second opener whose delimiter is a digit",
   "cat <<1 - <<EOF | codescout call doc -\nEOF\n1\n$(date)\nEOF", "heredoc"],
  ["no terminator and nothing to expand",
   "codescout call doc - <<EOF\nbody", "none"],
  ["a continued opener line and nothing to expand",
   "codescout call doc - <<EOF \\\n--json\nbody\nEOF", "none"],
  ["two bare openers and nothing to expand",
   "cat <<A - <<B | codescout call doc -\na\nA\nb\nB", "none"],
  ["a here-string beside the opener, nothing to expand",
   "codescout call doc - <<EOF <<< x\nbody\nEOF", "none"],
  ["a two-line --title before the opener",
   "codescout box b add --title \"a\nb\" --text body - <<EOF\nplain\nEOF", "none"],
  ["a known name in a JSON word, set on an earlier line",
   "ID=x\ncodescout call doc \"{\\\"id\\\":\\\"${ID}\\\"}\"", "none"],
  ["a name set only in a comment, JSON word",
   "# K=1\ncodescout call doc \"{$K}\"", "json"],
  ["a name set only as an argument, JSON word",
   "echo K=1; codescout call doc \"{$K}\"", "json"],
  ["a known name followed by backslash-newline, JSON word",
   "K=1; codescout call doc \"{$K\\\nB}\"", "json"],
  ["$[ ] arithmetic, JSON word",
   "codescout call doc \"{$[1+1]}\"", "json"],
  ["an escaped < before <<EOF",
   "K=1; codescout call doc - \\<<<EOF\n`date`\nEOF\ncodescout call doc \"{$K}\"", "heredoc"],
  ["echo undo sets nothing: do is a whole word",
   "echo undo K=1; codescout call doc - <<EOF\n$K\nEOF", "heredoc"],
  ["a <<- quoted heredoc before the name is set",
   "cat <<-\x27A\x27\nx\nA\nK=1; codescout call doc - <<EOF\n$K\nEOF", "none"],
  ["a here-string with a quoted word is no opener, so K is set before the tail",
   "cat <<<\x27x\x27; K=1; codescout call doc \"{$K}\"", "none"],
];
process.stdout.write(JSON.stringify(rows.map(([name, cmd, want]) => ({ name, cmd, want }))));
'
}

# The `codescout doc create|update` rows of the Rust table, same shape as rows_json.
doc_rows_json() {
    node --input-type=module -e '
const rows = [
  ["doc create, quoted heredoc delimiter is safe",
   "codescout doc create --kind spec --title t --rel-path docs/x.md --body - <<\x27EOF\x27\nb `x` $y\nEOF", "none"],
  ["doc create, bare <<EOF",
   "codescout doc create --kind spec --title t --rel-path docs/x.md --body - <<EOF\nb `x` $y\nEOF", "heredoc"],
  ["doc update, path-prefixed binary, bare <<EOF",
   "./target/debug/codescout doc update ID --body - <<EOF\nb\nEOF", "none"],
  ["doc update, --body double-quoted with a backtick",
   "codescout doc update ID --body \"run `ls`\"", "body"],
  ["doc update, --body= double-quoted with $",
   "codescout doc update ID --body=\"$HOME\"", "body"],
  ["doc update, --body single-quoted is safe",
   "codescout doc update ID --body \x27run `ls`\x27", "none"],
  ["doc update, --body double-quoted plain text is safe",
   "codescout doc update ID --body \"plain text\"", "none"],
  ["doc update, --title \"$X\" is not examined",
   "codescout doc update ID --title \"$X\" --body -", "none"],
  ["doc get is not examined",
   "codescout doc get ID --heading \"## A `x`\"", "none"],
  ["doc find is not examined",
   "codescout doc find --semantic \"a `b`\"", "none"],
  ["doc get with a bare heredoc is not a door write",
   "codescout doc get ID <<EOF\nx\nEOF", "none"],
  ["the words inside a quoted echo are not a doc invocation",
   "echo \"run codescout doc create\"", "none"],
  ["call with --body double-quoted: only doc verbs judge --body",
   "codescout call doc \x27{}\x27 --body \"$HOME\"", "none"],
  ["doc update, double-quoted JSON --patch-params is not examined",
   "codescout doc update ID --patch-params \"{\\\"a\\\":\\\"$V\\\"}\"", "none"],
  ["doc update, --title starting with { is not judged as JSON",
   "codescout doc update ID --title \"{$X}\"", "none"],
  ["doc update, a {-led --body is judged as a body",
   "codescout doc update ID --body \"{$x}\"", "body"],
  ["doc create, --body double-quoted with a backtick",
   "codescout doc create --kind spec --title t --rel-path docs/x.md --body \"a `x`\"", "body"],
  ["--body quotes a heredoc example, then a backtick",
   "codescout doc update ID --body \"Example:\n    cat <<EOF > f\n    x\n    EOF\nthen `date`\n\"", "body"],
  ["the same with a quoted delimiter",
   "codescout doc update ID --body \"Example:\n    cat <<\x27EOF\x27 > f\n    x\n    EOF\nthen `date`\n\"", "body"],
  ["doc update, a known name in a double-quoted --body",
   "B=x; codescout doc update ID --body \"$B\"", "none"],
  ["doc update, $, backslash-newline, then ( in --body",
   "codescout doc update ID --body \"$\\\n(date)\"", "body"],
  ["doc update, a known name followed by backslash-newline in --body",
   "K=1; codescout doc update ID --body \"$K\\\nB\"", "body"],
  ["doc update, a name set only in a comment",
   "# K=1\ncodescout doc update ID --body \"$K\"", "body"],
  ["doc update, a name set only as an argument",
   "echo K=1; codescout doc update ID --body=\"$K\"", "body"],
  ["doc update, $[ ] arithmetic in --body",
   "codescout doc update ID --body \"$[1+1]\"", "body"],
  ["doc update, a live --body= before a JSON word with a known name",
   "K=1; codescout doc update I --body=\"`date`\"\ncodescout call doc \"{$K}\"", "body"],
];
process.stdout.write(JSON.stringify(rows.map(([name, cmd, want]) => ({ name, cmd, want }))));
'
}

# Run the hook on a PreToolUse payload; echo its stdout.
run_hook() {
    local tool="$1" cmd="$2" input
    input=$(jq -n --arg t "$tool" --arg c "$cmd" --arg cwd "$PWD" \
        '{tool_name:$t, cwd:$cwd, tool_input:{command:$c}}')
    local out rc
    out=$(printf '%s' "$input" | node "$HOOK" 2>/dev/null)
    rc=$?
    printf '%s\nEXIT:%s\n' "$out" "$rc"
}

ok() { PASS=$((PASS + 1)); echo "PASS  $1"; }
bad() { FAIL=$((FAIL + 1)); echo "FAIL  $1"; echo "      $2"; }

# $1 label, $2 tool name, $3 command, $4 expectation: none | heredoc | json | body,
# $5 (optional) the example the deny reason must carry (default: the call form)
check() {
    local label="$1" tool="$2" cmd="$3" want="$4" hint out body exit_line reason decision
    if [[ $# -ge 5 ]]; then hint="$5"; else hint="--text body - <<'EOF'"; fi
    out=$(run_hook "$tool" "$cmd")
    exit_line=$(printf '%s\n' "$out" | tail -n1)
    body=$(printf '%s\n' "$out" | sed '$d')
    if [[ "$exit_line" != "EXIT:0" ]]; then
        bad "$label" "hook exit was not 0: $exit_line"
        return
    fi
    decision=allow
    if [[ -n "$body" ]]; then
        decision=$(printf '%s' "$body" | jq -r '.hookSpecificOutput.permissionDecision // "allow"' 2>/dev/null || echo "unparseable")
    fi
    reason=$(printf '%s' "$body" | jq -r '.hookSpecificOutput.permissionDecisionReason // ""' 2>/dev/null)
    case "$want" in
        none)
            if [[ -z "$body" && "$decision" == "allow" ]]; then ok "$label"; else bad "$label" "expected no output, got: $body"; fi
            ;;
        heredoc|json|body)
            local needle="is unquoted"
            [[ "$want" == "json" ]] && needle="the JSON argument is in double quotes"
            [[ "$want" == "body" ]] && needle="the --body text is in double quotes"
            if [[ "$decision" != "deny" ]]; then bad "$label" "expected deny, got: ${body:-<empty>}"; return; fi
            if [[ "$reason" != *"$needle"* ]]; then bad "$label" "reason lacks '$needle': $reason"; return; fi
            if [[ "$reason" != *"$hint"* ]]; then bad "$label" "reason lacks the example '$hint': $reason"; return; fi
            if [[ "$reason" != *"use run_command with acknowledge_risk=true. To expand on purpose, set every value "*". Found: "* ]]; then bad "$label" "reason lacks the acknowledge_risk and expand-on-purpose sentences: $reason"; return; fi
            ok "$label"
            ;;
    esac
}

# --- The 93-row table -------------------------------------------------------------
ROWS=$(rows_json)
N=$(printf '%s' "$ROWS" | jq 'length')
if [[ "$N" != "93" ]]; then
    bad "table has 93 rows" "got $N"
fi
for ((i = 0; i < N; i++)); do
    name=$(printf '%s' "$ROWS" | jq -r ".[$i].name")
    cmd=$(printf '%s' "$ROWS" | jq -r ".[$i].cmd")
    want=$(printf '%s' "$ROWS" | jq -r ".[$i].want")
    check "row $((i + 1)): $name" Bash "$cmd" "$want"
done

# --- The doc create|update rows of the Rust table -----------------------------------
DOC_ROWS=$(doc_rows_json)
DN=$(printf '%s' "$DOC_ROWS" | jq 'length')
if [[ "$DN" != "26" ]]; then
    bad "doc table has 26 rows" "got $DN"
fi
for ((i = 0; i < DN; i++)); do
    name=$(printf '%s' "$DOC_ROWS" | jq -r ".[$i].name")
    cmd=$(printf '%s' "$DOC_ROWS" | jq -r ".[$i].cmd")
    want=$(printf '%s' "$DOC_ROWS" | jq -r ".[$i].want")
    check "doc row $((i + 1)): $name" Bash "$cmd" "$want" "--body - <<'EOF'"
done

# --- Refusal text, ported exactly from run_command step 2.6b ----------------------
HEREDOC_CMD=$'codescout call doc \'{"action":"update","id":"x"}\' --text body - <<EOF\nrun `ls` here\nEOF'
JSON_CMD='codescout call doc "{\"body\":\"run `ls`\"}"'
out=$(run_hook Bash "$HEREDOC_CMD" | sed '$d')
reason=$(printf '%s' "$out" | jq -r '.hookSpecificOutput.permissionDecisionReason // ""')
want_heredoc_err='the heredoc `<<EOF` is unquoted, so the shell runs backticks and expands `$` in its body before codescout reads it'
want_create='codescout call doc '\''{"action":"create","kind":"…","title":"…","rel_path":"docs/…"}'\'' --text body - <<'\''EOF'\'
want_update='codescout call doc '\''{"action":"update","id":"…","patch":{}}'\'' --text /patch/body - <<'\''EOF'\'
want_last='To run it as written anyway, use run_command with acknowledge_risk=true.'
for needle in "$want_heredoc_err" "$want_create" "$want_update" "$want_last" \
    'Put the body after the command with a quoted delimiter, and keep the JSON in single quotes:' \
    'An update that overwrites a whole body:'; do
    if [[ "$reason" == *"$needle"* ]]; then ok "heredoc refusal contains: ${needle:0:50}"; else bad "heredoc refusal contains: ${needle:0:50}" "$reason"; fi
done
if [[ "$reason" == *"ask the user to approve"* ]]; then bad "refusal does not ask for an approval a hard deny cannot give" "$reason"; else ok "refusal does not ask for an approval a hard deny cannot give"; fi

out=$(run_hook Bash "$JSON_CMD" | sed '$d')
reason=$(printf '%s' "$out" | jq -r '.hookSpecificOutput.permissionDecisionReason // ""')
want_json_err='the JSON argument is in double quotes, so the shell runs backticks and expands `$` in it before codescout reads it: {\"body\":\"run `ls`\"}'
if [[ "$reason" == *"$want_json_err"* ]]; then ok "json refusal names the argument excerpt"; else bad "json refusal names the argument excerpt" "$reason"; fi

# --- Doc refusal text: the --body wording, the excerpt, the doc example only --------
BODY_CMD='codescout doc update ID --body "run `ls`" --json'
out=$(run_hook Bash "$BODY_CMD" | sed '$d')
reason=$(printf '%s' "$out" | jq -r '.hookSpecificOutput.permissionDecisionReason // ""')
want_body_err='the --body text is in double quotes, so the shell runs backticks and expands `$` in it before codescout reads it: run `ls`'
want_doc_hint="codescout doc update <id> --body - <<'EOF'"
if [[ "$reason" == *"$want_body_err"* && "$reason" != *"run \`ls\`\""* ]]; then ok "body refusal names the body word, cut at the closing quote"; else bad "body refusal names the body word, cut at the closing quote" "$reason"; fi
if [[ "$reason" == *"$want_doc_hint"* && "$reason" != *"codescout call doc"* ]]; then ok "doc-only refusal carries the doc example, not the call one"; else bad "doc-only refusal carries the doc example, not the call one" "$reason"; fi
MIXED_CMD=$'codescout call doc \'{}\' --text body - <<EOF\nb `x`\nEOF\ncodescout doc update ID --body -'
out=$(run_hook Bash "$MIXED_CMD" | sed '$d')
reason=$(printf '%s' "$out" | jq -r '.hookSpecificOutput.permissionDecisionReason // ""')
if [[ "$reason" == *"codescout call doc"* && "$reason" == *"$want_doc_hint"* ]]; then ok "call plus doc refusal carries both examples"; else bad "call plus doc refusal carries both examples" "$reason"; fi

# --- The sentence that says how to expand on purpose, and the live text it names ------------------
SENTENCE='To expand on purpose, set every value at the start of the command (`V=$(…)`), before the first heredoc, JSON or --body, and use only `$V` after it; move other commands to their own call. Found: '
# $1 label, $2 command, $3 the live text: the reason must end with the sentence and that text.
found() {
    local reason
    reason=$(run_hook Bash "$2" | sed '$d' | jq -r '.hookSpecificOutput.permissionDecisionReason // ""')
    if [[ "$reason" == *"acknowledge_risk=true. $SENTENCE$3" ]]; then ok "$1"; else bad "$1" "$reason"; fi
}
found "heredoc: the live text stops at the line break" "$HEREDOC_CMD" '`ls` here'
found "heredoc: the live text is cut at 40 characters" \
    $'codescout call doc - <<EOF\nsee $(printf 0123456789012345678901234567890123456789)\nEOF' '$(printf 0123456789012345678901234567890'
found "heredoc: a name the command does not set" $'codescout call doc - <<EOF\nat $SHA now\nEOF' '$SHA now'
found "JSON: the live text" "$JSON_CMD" '`ls`\"}"'
found "--body: the live text" 'codescout doc update ID --body "run `ls`" --json' '`ls`" --json'

# --- Text around the door call --------------------------------------------------------------------
# The rows of two Rust tests, `door_shell_refusal_passes_a_safe_heredoc_after_json_text_of_an_earlier_command`
# and `door_shell_refusal_keeps_live_text_around_the_door_call`: name, command, expectation, live text.
AROUND_ROWS=$(node --input-type=module - <<'JS'
const rows = [
  ["the reported call",
   "E=x\nprintf '#!/bin/sh\\necho \"{\\\\\"a\\\\\": null}\"\\n' >/dev/null; PATH=/usr/bin:$PATH true | tail -1\ncodescout box scratch list >/dev/null\ncat <<EOF\nEntry: $E\nEOF", "none", ""],
  ["the word `codescout` in a path before the text is no door call",
   "cd /src/codescout && E=x\nprintf '\"{\\\"a\\\": null}\"' >/dev/null; PATH=/usr/bin:$PATH true\ncodescout box b add --text body - <<EOF\nEntry: $E\nEOF", "none", ""],
  ["the same with a clean JSON argument and a clean --body word of the door call itself",
   "E=x; printf '\"{}\"'; PATH=/usr/bin:$PATH true\ncodescout call doc \"{}\"; cat <<EOF\nEntry: $E\nEOF", "none", ""],
  ["",
   "E=x; echo '--body \"y\"'; PATH=/usr/bin:$PATH true\ncodescout doc update ID --body \"plain\"; cat <<EOF\nEntry: $E\nEOF", "none", ""],
  ["`IFS=` directly before a `read` in front of the heredoc",
   "IFS=\"{}\"; read -r a <f; codescout call doc - <<EOF\n[$IFS]\nEOF", "none", ""],
  ["a `--body \"` of another command",
   "E=x; echo '--body \"y\"'; PATH=/usr/bin:$PATH true\ncodescout doc update ID --body - <<EOF\nEntry: $E\nEOF", "none", ""],
  ["an unset name in the heredoc, after JSON text of an earlier command",
   "printf '\"{}\"'; PATH=/bin:$PATH true\ncodescout box list\ncat <<EOF\nEntry: $UNSET\nEOF", "heredoc", "$UNSET"],
  ["the same in a JSON argument",
   "printf '\"{}\"'; PATH=/bin:$PATH true\ncodescout call doc \"{\\\"a\\\":\\\"$UNSET\\\"}\"", "json", "$UNSET\\\"}\""],
  ["the same in a --body word",
   "echo '--body \"y\"'; PATH=/bin:$PATH true\ncodescout doc update ID --body \"$UNSET\"", "body", "$UNSET\""],
  ["a redirection in front of the command word, then a clean heredoc",
   "<<EOF codescout box b add --text body -\nEntry: $UNSET\nEOF\ncat <<B\nplain\nB", "heredoc", "$UNSET"],
  ["the same, split by a backslash-newline",
   "<\\\n<EOF codescout box b add --text body -\n$UNSET\nEOF\ncat <<B\nplain\nB", "heredoc", "$UNSET"],
  ["the hint reads the word that the gate names, not a later or an earlier live text",
   "PATH=/bin:$PATH; J=\"{$A}\"; codescout call doc \"$J\"; cat <<EOF\n$B\nEOF", "json", "$A}\"; codescout call doc \"$J\"; cat <<EOF"],
  ["an earlier or a later text that reads like the word is not that word",
   "cd $HOME/x; codescout doc update ID --body \"$H\"; echo \"$HOME\"", "body", "$H\"; echo \"$HOME\""],
  ["",
   "echo '$K'; K=1; codescout doc update ID --body \"$K\"; echo \"$U\"", "body", "$U\""],
  ["a word at the end of the command, after a quoted heredoc and a decoy",
   "printf '\"{}\"'; PATH=/bin:$PATH true\ncat <<'A'\nx\nA\ncodescout call doc \"{$U}\"", "json", "$U}\""],
  ["the gate names a word that is fine, but a later one is live",
   "K=1; codescout call doc \"{$K}\" \"{$UNSET}\"", "json", "$UNSET}\""],
  ["JSON built in a variable, then a clean heredoc",
   "J=\"{`date`}\"; codescout call doc \"$J\"; cat <<EOF\nplain\nEOF", "json", "`date`}\"; codescout call doc \"$J\"; cat <"],
  ["JSON piped into the door, then a clean heredoc",
   "echo \"{$UNSET}\" | codescout call doc -; cat <<EOF\nplain\nEOF", "json", "$UNSET}\" | codescout call doc -; cat <<E"],
  ["JSON piped into the door, and no other start",
   "PATH=/bin:$PATH; echo \"{$UNSET}\" | codescout call doc -", "json", "$UNSET}\" | codescout call doc -"],
  ["apostrophes in comments do not hide the JSON argument between them",
   "cd /src/tree; codescout box list # don't\ncodescout call doc \"{`date`}\" # won't\ncat <<EOF\nplain\nEOF", "json", "`date`}\" # won't"],
  ["the same with a second door call after it",
   "codescout box list # don't\ncodescout call doc \"{`date`}\" # won't\ncodescout box list\ncat <<EOF\nplain\nEOF", "json", "`date`}\" # won't"],
  ["the same for a --body word",
   "cd /src/tree; codescout box list # don't\ncodescout doc update ID --body \"`date`\" # won't\ncat <<EOF\nplain\nEOF", "body", "`date`\" # won't"],
  ["set before the JSON that is piped into the door",
   "K=1; echo \"{$K}\" | codescout call doc -", "none", ""],
];
process.stdout.write(JSON.stringify(rows.map(([name, cmd, want, live]) => ({ name, cmd, want, live }))));
JS
)
AN=$(printf '%s' "$AROUND_ROWS" | jq 'length')
if [[ "$AN" != "23" ]]; then
    bad "around table has 23 rows" "got $AN"
fi
for ((i = 0; i < AN; i++)); do
    name=$(printf '%s' "$AROUND_ROWS" | jq -r ".[$i].name")
    cmd=$(printf '%s' "$AROUND_ROWS" | jq -r ".[$i].cmd")
    want=$(printf '%s' "$AROUND_ROWS" | jq -r ".[$i].want")
    live=$(printf '%s' "$AROUND_ROWS" | jq -r ".[$i].live")
    hint="--text body - <<'EOF'"
    [[ "$want" == "body" ]] && hint="--body - <<'EOF'"
    check "around $((i + 1)): $name" Bash "$cmd" "$want" "$hint"
    [[ "$want" == "none" ]] || found "around $((i + 1)), the live text: $name" "$cmd" "$live"
done

# --- What the shell reads as an opener ------------------------------------------------------------
# Quotes, comments, `$(…)`, arithmetic and the delimiter word. Each row was run in bash 5.3, the two that
# say so in `bash --posix`: a refused row runs live text and a door call. Name, command, expectation.
LEX_ROWS=$(node --input-type=module - <<'JS'
const door = (word, body = "`id`", end = word) => `codescout box b add --text body - <<${word}\n${body}\n${end}`;
const rows = [
  // An opener that is only text.
  ["a quoted <<X on the line before", `echo 'use <<X'\n${door("EOF")}`, "heredoc"],
  ["a double-quoted <<X on the line before", `echo "use <<X"\n${door("EOF")}`, "heredoc"],
  ["an escaped <<X on the line before", `echo \\<\\<X\n${door("EOF")}`, "heredoc"],
  ["a quoted << word that spans lines", `echo 'a\ncat <<X\nb'\n${door("EOF")}`, "heredoc"],
  ["a comment that names <<EOF above", `# <<EOF\n${door("EOF")}`, "heredoc"],
  ["a comment that names <<X after a command", `true;# <<X\n${door("EOF")}`, "heredoc"],
  ["a quoted <<X before a quoted heredoc", `echo 'use <<X'\n${door("'EOF'", "`id`", "EOF")}`, "none"],
  ["a door call named only in a comment", "# codescout box list\ncat <<EOF\n`id`\nEOF", "none"],
  // Quotes that open nothing.
  ["an apostrophe in a comment", `true # the box's entries\n${door("EOF")}`, "heredoc"],
  ["an apostrophe in a comment, JSON word", "true # the box's entries\ncodescout call doc \"{$x}\"", "json"],
  ["an apostrophe in a comment, --body word", "true # the box's entries\ncodescout doc update ID --body \"$x\"", "body"],
  ["an apostrophe in a comment, quoted heredoc", `true # the box's entries\n${door("'EOF'", "`id`", "EOF")}`, "none"],
  ["a # inside a word starts no comment", `echo a#b; ${door("EOF")}`, "heredoc"],
  ["a comment after a continued line", `true \\\n# it's\n${door("EOF")}`, "heredoc"],
  ["a continued word with a # starts no comment", `echo a\\\n#b; ${door("EOF")}`, "heredoc"],
  ["$'don\\'t' before", `echo $'don\\'t'\n${door("EOF")}`, "heredoc"],
  ["$'don\\'t' before a quoted heredoc", `echo $'don\\'t'\n${door("'EOF'", "`id`", "EOF")}`, "none"],
  ["$' inside double quotes is no ANSI-C quote", `echo "a $'b"\n${door("EOF")}`, "heredoc"],
  ["an apostrophe in the body of a quoted heredoc", `cat <<\\A\nit's\nA\n${door("EOF")}`, "heredoc"],
  // The delimiter word.
  ["<<1", door("1"), "heredoc"],
  ["<<EOF-2", door("EOF-2"), "heredoc"],
  ["<<- strips the tabs before the terminator", `cat <<-'1'\n\tit's\n\t1\n${door("EOF")}`, "heredoc"],
  ["<<'1'", door("'1'", "`id`", "1"), "none"],
  ["<<\"1\"", door("\"1\"", "`id`", "1"), "none"],
  ["<<\\1", door("\\1", "`id`", "1"), "none"],
  ["<<E'O'F", door("E'O'F", "`id`", "EOF"), "none"],
  ["<<'A B'", door("'A B'", "`id`", "A B"), "none"],
  ["<<$'A' ends at A", `cat <<$'A'\nit's\nA\n${door("EOF")}`, "heredoc"],
  ["a - in a quoted delimiter word", `cat <<'A'-2\nit's\nA-2\n${door("EOF")}`, "heredoc"],
  ["a delimiter ends at a |", `cat <<'A'|cat\nit's\nA\n${door("EOF")}`, "heredoc"],
  ["<<'EOF-2' ends at EOF-2, not at EOF", `${door("'EOF-2'", "EOF\ncat <<X\n`id`\nX", "EOF-2")}`, "none"],
  ["<<E'O'F, then a bare one", `cat <<E'O'F\nx\nEOF\n${door("EOF")}`, "heredoc"],
  ["an indented terminator does not end a quoted body", door("'EOF'", "  EOF\ncat <<X\n`id`\nX", "EOF"), "none"],
  ["backslash-newline joins the lines of a bare body", `cat <<A\nx\\\nA\nit's\nA\n${door("EOF")}`, "heredoc"],
  ["two backslashes join nothing", `cat <<A\nx\\\\\nA\n${door("EOF")}`, "heredoc"],
  ["a quoted body joins nothing", `cat <<'A'\nit's\\\nA\n${door("EOF")}`, "heredoc"],
  ["A) ends no body outside $(…)", `cat <<'A'\nA)\nit's\nA\n${door("EOF")}`, "heredoc"],
  ["<<, backslash-newline, a quoted delimiter", door("\\\n'EOF'", "`id`", "EOF"), "none"],
  ["<<, backslash-newline, then - and a tab", `cat <<\\\n-'A'\nit's\n\tA\n${door("EOF")}`, "heredoc"],
  ["<<, backslash-newline, then < is a here-string", `cat <<\\\n<A; ${door("EOF")}`, "heredoc"],
  // More than one opener on a line.
  ["<<'A' and <<B on one line", "cat <<'A' && codescout box b add --text body - <<B\na\nA\n`id`\nB", "heredoc"],
  ["<<'A' <<'B' on one line", "cat <<'A' && codescout box b add --text body - <<'B'\na\nA\n`id`\nB", "none"],
  ["a door call after two bodies", `cat <<'A' <<'B'\nit's\nA\nit's\nB\n${door("EOF")}`, "heredoc"],
  ["a here-string beside an opener", "cat <<<word; codescout box b add --text body - <<EOF\n`id`\nEOF", "heredoc"],
  ["a here-string beside a quoted opener", "codescout box b add --text body - <<'EOF' <<<word\n`id` it's\nEOF\ntrue", "none"],
  // Substitution starts fresh quote rules, also inside double quotes.
  ["a commit message heredoc in \"$(…)\", then a door call",
   `git commit -m "$(cat <<'EOF'\nsay "hi, it's\nEOF\n)"\n${door("EOF")}`, "heredoc"],
  ["the same with a quoted door heredoc",
   `git commit -m "$(cat <<'EOF'\nsay "hi, it's\ncodescout box list\nEOF\n)"\n${door("'EOF'", "`id`", "EOF")}`, "none"],
  ["a commit message that names a door call",
   "git commit -m \"$(cat <<'EOF'\nsay \"hi\"\ncodescout box list <<X\n\"it's\"\nEOF\n)\"; cat <<EOF\n`id`\nEOF", "none"],
  ["EOF) ends a body inside $(…)", `x=$(cat <<'EOF'\nit's\nEOF)\n${door("EOF")}`, "heredoc"],
  ["\"$(echo \"it's\")\" before", `echo "$(echo "it's")"\n${door("EOF")}`, "heredoc"],
  ["a door call inside \"$(…)\"", `x="$(${door("EOF")}\n)"`, "heredoc"],
  ["a door call inside \"$(…)\", quoted heredoc", `x="$(${door("'EOF'", "`id`", "EOF")}\n)"`, "none"],
  ["an apostrophe in backticks", `echo "a \`echo don\\'t\` b" "\`echo "it's"\`"\n${door("EOF")}`, "heredoc"],
  ["EOF) ends a body inside <(…)", `cat <(cat <<'A'\nit's\nA)\n${door("EOF")}`, "heredoc"],
  ["parentheses inside $(…)", `x="$( (echo a); echo "it's" )"\n${door("EOF")}`, "heredoc"],
  ["a case pattern does not end $(…)",
   `x="$(case "$HOME x" in (a) ;; b|*) echo "it's";; esac)"\n${door("EOF")}`, "heredoc"],
  ["a case on $(…)", `x="$(case $(uname $(echo -s)) in *) echo "it's";; esac)"\n${door("EOF")}`, "heredoc"],
  ["a case on \"$(…)\" with quotes in it", `x="$(case "$(echo "a b")" in *) echo "it's";; esac)"\n${door("EOF")}`, "heredoc"],
  ["a case on $(…) with a quoted parenthesis", `x="$(case "$(echo 'a(')" in *) echo "it's";; esac)"\n${door("EOF")}`, "heredoc"],
  ["a case on backticks, ${…} and an escaped blank", `x="$(case \`echo a\`\${N:-a b}\\ c in *) echo "it's";; esac)"\n${door("EOF")}`, "heredoc"],
  ["esac ends the case", `x="$(case a in a) echo b;; esac)" y="it's"\n${door("EOF")}`, "heredoc"],
  ["case as an argument is no statement", `x="$(echo case a in)" y="it's"\n${door("EOF")}`, "heredoc"],
  ["a comment ends with its backticks", `x=\`true # it\`; ${door("EOF")}`, "heredoc"],
  ["a door call that is only quoted", "echo 'run codescout box list'; cat <<EOF\n`id`\nEOF", "none"],
  // The command word in quotes.
  ["a quoted path is a door call", `"$HOME/bin/${door("EOF").replace(" ", '" ')}`, "heredoc"],
  ["a quoted path before a --body word", "'/opt/codescout' doc update ID --body \"`id`\"", "body"],
  ["the quoted name is a door call", `"codescout" ${door("EOF").slice(10)}`, "heredoc"],
  ["a path and its verb in one quoted text are no door call",
   "echo \"/opt/codescout box list\"; cat <<EOF\n`id`\nEOF", "none"],
  ["a quoted text that ends in the name is no door call",
   "echo \"run codescout\" box; cat <<EOF\n`id`\nEOF", "none"],
  ["a quoted search word and a folder named box", "grep 'codescout' box/x <<EOF\n`id`\nEOF", "none"],
  ["a search word and a file named box.md", "grep codescout box.md; cat <<EOF\n`id`\nEOF", "none"],
  ["a newline inside $(…) does not start the body",
   `cat <<'A'; echo $(echo 'x\nA\nb')\nits\nA\n${door("EOF")}`, "heredoc"],
  ["the same outside quotes", `cat <<'A'; echo $(echo x\necho 'y\nA\nb')\nits\nA\n${door("EOF")}`, "heredoc"],
  ["$(…) closes on the opener line", `echo $(cat <<'A')\nit's\nA\n${door("EOF")}`, "heredoc"],
  ["a body that $(…) leaves open comes first", `cat <<'A'; echo $(cat <<'B')\nx\nB\nit's\nA\n${door("EOF")}`, "heredoc"],
  ["a # after <(…) is inside the word", `cat <(echo a)#'x\n${door("'EOF'", "`id`", "EOF")}\ncat <<X\n\`id\`\nX\n'`, "none"],
  ["two heredoc queues: <(…) and the line", `cat <<'A' - <(cat <<'B'\nit's\nB\n)\nit's\nA\n${door("EOF")}`, "heredoc"],
  // `${…}`.
  ["$${ opens nothing", `echo "$\${"\n${door("EOF")}`, "heredoc"],
  ["a # in ${…} starts no comment", `echo \${N/ #/_}; ${door("EOF")}`, "heredoc"],
  ["a } in double quotes does not end ${…}", `echo \${N:-"}'"}\n${door("EOF")}`, "heredoc"],
  ["a } in single quotes does not end ${…}", `echo \${N:-'}"'}\n${door("EOF")}`, "heredoc"],
  ["$'don\\'t' in ${…}", `echo \${N:-$'don\\'t'}\n${door("EOF")}`, "heredoc"],
  ["<(…) in ${…}", `cat \${N:-<(echo a # it's\n)}\n${door("EOF")}`, "heredoc"],
  ["a quote in the pattern of \"${…}\"", `echo "\${N%'"'*}"\n${door("EOF")}`, "heredoc"],
  ["the same after a subscript with a $", `z=(a); i=0; echo "\${z[$i]%'"'}"\n${door("EOF")}`, "heredoc"],
  ["the same after a nested subscript", `z=(a); b=(0); echo "\${z[b[0]]%'"'}"\n${door("EOF")}`, "heredoc"],
  ["bash --posix: an apostrophe in the word of \"${…}\"", `echo "\${N:-the box's owner}"\n${door("EOF")}`, "heredoc"],
  ["bash --posix: the same before a --body word",
   "echo \"${1:-don't}\"\ncodescout doc update ID --body \"`id`\"", "body"],
  // A --body word on the next line.
  ["--body, backslash-newline, live text", "codescout doc update ID --body \\\n  \"run `id`\"", "body"],
  ["the same with a name set before it", "K=1; codescout doc update ID --body \\\n  \"$K\"", "none"],
  ["--body=, backslash-newline, live text", "codescout doc update ID --body=\\\n\"run `id`\"", "body"],
  ["--bodyx is another flag", "codescout doc update ID --bodyx \\\n  \"run `id`\"", "none"],
  // A shift is no opener.
  ["((z=1<<2)) before a bare heredoc", `((z=1<<2))\n${door("EOF")}`, "heredoc"],
  ["$[z[1]<<2] before a bare heredoc", `echo $[z[1]<<2]\n${door("EOF")}`, "heredoc"],
  ["a[1<<2]= before a bare heredoc", `z[1<<2]=x\n${door("EOF")}`, "heredoc"],
  ["a[b[0]<<A]+= before a bare heredoc", `z[z[0]<<A]+=x\n${door("EOF")}`, "heredoc"],
  ["a=([1<<2]=x) before a bare heredoc", `z=([1<<2]=x)\n${door("EOF")}`, "heredoc"],
  ["a door call in a subscript", "declare -A m; m[$(codescout call doc \"{`id`}\")x]=1", "json"],
  ["a [1] that is no subscript", `echo a[1] <<'A'\nit's\nA\n${door("EOF")}`, "heredoc"],
  ["$((1<<2)) before a bare heredoc", `echo $((1<<2))\n${door("EOF")}`, "heredoc"],
  ["(( that is two subshells", `((${door("EOF")}\n); true)`, "heredoc"],
  ["a delimiter word ends at the closing backtick", `x=\`cat <<'A'\`\nA\n${door("EOF")}`, "heredoc"],
  // `case` and subscripts: the rows of the Rust test `heredoc_bodies_are_the_ones_the_shell_reads`,
  // each in front of a door call.
  ["rust: x=\"$(case \"$1 x\" in (a) ;; b|*) echo \"it's\";; esac)\" <<A\n\u00e9\nA", `${"x=\"$(case \"$1 x\" in (a) ;; b|*) echo \"it's\";; esac)\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(if a; then case a in a) echo \"'\";; esac; fi)\" <<A\n\u00e9\nA", `${"x=\"$(if a; then case a in a) echo \"'\";; esac; fi)\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(case a in a) b;; esac)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(case a in a) b;; esac)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(echo case a in)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(echo case a in)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$({ :; } >case; echo in b)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$({ :; } >case; echo in b)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(for i in 1; do :; done >case; echo in)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(for i in 1; do :; done >case; echo in)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$({ cat; } <<<case; case a in a) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$({ cat; } <<<case; case a in a) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(echo \\>|case a in a) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(echo \\>|case a in a) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(case a in a) if true; then echo b; fi esac)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(case a in a) if true; then echo b; fi esac)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(case a in a) { echo b; } esac)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(case a in a) { echo b; } esac)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(case a in a) for i in 1; do echo b; done esac)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(case a in a) for i in 1; do echo b; done esac)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(case a in a) case b in b) echo c;; esac esac)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(case a in a) case b in b) echo c;; esac esac)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(if { true; } then case a in a) echo \"it's\";; esac fi)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(if { true; } then case a in a) echo \"it's\";; esac fi)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(a=(case a in b))\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(a=(case a in b))\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(declare -a k=(\nif\ncase\nesac # it's\nin\n); echo b)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(declare -a k=(\nif\ncase\nesac # it's\nin\n); echo b)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(a=(case); echo in; echo \"it's\")\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(a=(case); echo in; echo \"it's\")\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(case a in (case) :;; esac; echo \"it's\")\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(case a in (case) :;; esac; echo \"it's\")\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(case a in b|case ) :;; esac; echo \"it's\")\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(case a in b|case ) :;; esac; echo \"it's\")\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(echo &>case a in b)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(echo &>case a in b)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(echo >|case a in b)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(echo >|case a in b)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: (echo [1<<2]=x)\nit's\n2]=x", `${"(echo [1<<2]=x)\nit's\n2]=x"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(echo ${u} case a in b)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(echo ${u} case a in b)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(echo `z` case a in)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(echo `z` case a in)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(echo do case a in b)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(echo do case a in b)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(echo $(z) case a in)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(echo $(z) case a in)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(echo \\; case a in)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(echo \\; case a in)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(if case a in a) echo \"it's\";; esac; then b=1; fi)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(if case a in a) echo \"it's\";; esac; then b=1; fi)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(while ! case a in a) echo \"it's\";; esac; do b=1; done)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(while ! case a in a) echo \"it's\";; esac; do b=1; done)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(case a in a) echo esac;; b) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(case a in a) echo esac;; b) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(case a in esacs) echo b;; b) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(case a in esacs) echo b;; b) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(case \"$(echo \"a b\")\" in *) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(case \"$(echo \"a b\")\" in *) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(case \"a\\\"b\" in *) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(case \"a\\\"b\" in *) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(case ${z:-${u} b} in *) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(case ${z:-${u} b} in *) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(case in in in) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(case in in in) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(case a in esac; echo b)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(case a in esac; echo b)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: a[$((1))<<2]=x <<A\n\u00e9\nA", `${"a[$((1))<<2]=x <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: a[$(echo 1)<<2]=x <<A\n\u00e9\nA", `${"a[$(echo 1)<<2]=x <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: a[$(echo 1)+(1<<2)]=x <<A\n\u00e9\nA", `${"a[$(echo 1)+(1<<2)]=x <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: true; a=([1]=y [1<<2]=x) <<A\n\u00e9\nA", `${"true; a=([1]=y [1<<2]=x) <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: echo [; cat <<A; echo ]=x\n\u00e9'\nA", `${"echo [; cat <<A; echo ]=x\n\u00e9'\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(case ${u:-a b} in a) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(case ${u:-a b} in a) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(case a\\ b in a) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(case a\\ b in a) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(case $(uname -s) in L) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(case $(uname -s) in L) echo \"it's\";; esac)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$( (case a in a) b;; esac); echo \"it's\")\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$( (case a in a) b;; esac); echo \"it's\")\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$(echo undo case a in)\" y=\"it's\" <<A\n\u00e9\nA", `${"x=\"$(echo undo case a in)\" y=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: a=([1<<2]=x) <<A\n\u00e9\nA", `${"a=([1<<2]=x) <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: echo a[^\"]=\"b <<A\n\u00e9\nA", `${"echo a[^\"]=\"b <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: echo x[']=']=\"it's\" <<A\n\u00e9\nA", `${"echo x[']=']=\"it's\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=\"$( (ls); cat <<A\n\u00e9\"\nA\n)\"", `${"x=\"$( (ls); cat <<A\n\u00e9\"\nA\n)\""}\n${door("EOF")}`, "heredoc"],
  ["rust: cat <<A - <(cat <<B)\nA\nB\nb\nA", `${"cat <<A - <(cat <<B)\nA\nB\nb\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: ls > >(cat <<A\n\u00e9\nA\n) <<B\n\u00e9\nB", `${"ls > >(cat <<A\n\u00e9\nA\n) <<B\n\u00e9\nB"}\n${door("EOF")}`, "heredoc"],
  ["rust: ls > >(cat <<A\n\u00e9\nA)", `${"ls > >(cat <<A\n\u00e9\nA)"}\n${door("EOF")}`, "heredoc"],
  ["rust: (cat <<A\nA)\nA\n)", `${"(cat <<A\nA)\nA\n)"}\n${door("EOF")}`, "heredoc"],
  ["rust: x=$(cat <<A\nA)", `${"x=$(cat <<A\nA)"}\n${door("EOF")}`, "heredoc"],
  ["rust: cat <<A\n\u00e9\\\\\nA", `${"cat <<A\n\u00e9\\\\\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: cat <<A\n\u00e9\\\\\\\nA\nA", `${"cat <<A\n\u00e9\\\\\\\nA\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: echo \"${x/'\"'/}\" <<A\n\u00e9\nA", `${"echo \"${x/'\"'/}\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: echo \"${x:-${y:-it's}}\" <<A\n\u00e9\nA", `${"echo \"${x:-${y:-it's}}\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: echo ${x:-$'\\''} <<A\n\u00e9\nA", `${"echo ${x:-$'\\''} <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: echo \"${x^'\"'}\" <<A\n\u00e9\nA", `${"echo \"${x^'\"'}\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: echo \"${x,'\"'}\" <<A\n\u00e9\nA", `${"echo \"${x,'\"'}\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: echo \"${a[$i]%'\"'}\" <<A\n\u00e9\nA", `${"echo \"${a[$i]%'\"'}\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: echo \"${a[b[0]+1]%'\"'}\" <<A\n\u00e9\nA", `${"echo \"${a[b[0]+1]%'\"'}\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: echo \"${a[$i]:-it's}\" <<A\n\u00e9\nA", `${"echo \"${a[$i]:-it's}\" <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["rust: echo `echo \\`it\\`\"` <<A\n\u00e9\nA", `${"echo `echo \\`it\\`\"` <<A\n\u00e9\nA"}\n${door("EOF")}`, "heredoc"],
  ["a case after `time`", `${"x=\"$(time case a in a) echo \"it's\";; esac)\" y=\"it's\""}\n${door("EOF")}`, "heredoc"],
];
process.stdout.write(JSON.stringify(rows.map(([name, cmd, want]) => ({ name, cmd, want }))));
JS
)
LN=$(printf '%s' "$LEX_ROWS" | jq 'length')
if [[ "$LN" != "168" ]]; then
    bad "opener table has 168 rows" "got $LN"
fi
for ((i = 0; i < LN; i++)); do
    name=$(printf '%s' "$LEX_ROWS" | jq -r ".[$i].name")
    cmd=$(printf '%s' "$LEX_ROWS" | jq -r ".[$i].cmd")
    want=$(printf '%s' "$LEX_ROWS" | jq -r ".[$i].want")
    hint="--text body - <<'EOF'"
    [[ "$want" == "body" ]] && hint="--body - <<'EOF'"
    check "opener $((i + 1)): $name" Bash "$cmd" "$want" "$hint"
done

# --- Not a Bash call, or nothing to judge: the hook stays silent -------------------
check "non-Bash tool is ignored" Read "$HEREDOC_CMD" none
check "codescout's own run_command is ignored (its gate refuses there)" run_command "$HEREDOC_CMD" none
check "empty command is ignored" Bash "" none
out=$(printf 'not json' | node "$HOOK" 2>/dev/null; echo "EXIT:$?")
if [[ "$out" == "EXIT:0" ]]; then ok "unparseable stdin exits 0 silently"; else bad "unparseable stdin exits 0 silently" "$out"; fi

echo
echo "door-shell-guard: $PASS passed, $FAIL failed"
[[ "$FAIL" -eq 0 ]]
