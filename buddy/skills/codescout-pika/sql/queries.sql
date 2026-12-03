-- Pika queries against codescout's tool_calls — Iron Law predicate matrix
-- + judgment-based tool-bug candidate query.
-- Each query takes :since_id (and Iron Law 4 also takes :home_project).
-- NOTE: codescout writes outcome ∈ {'success','error','recoverable_error'} (src/usage/db.rs)
-- — NOT 'ok'. Any predicate filtering on outcome MUST use these values; an earlier
-- 'ok' assumption made Iron Law 1/2 match zero rows and the tool-bug query match every row.

-- === Iron Law 1: read_file on source, whole file ===
-- Anchor: subkind = 'iron_law_1'
-- INTENT: a whole-file read_file of source should have been symbols(...). A read with a line
-- range (start_line/end_line/offset/limit) is the allowed form for imports and glue, so it is
-- not a candidate. Measured on one machine: 22270 successful read_file calls named a .rs path,
-- 250 of them without a range.
SELECT id, called_at, input_json
FROM tool_calls
WHERE tool_name = 'read_file'
  AND outcome = 'success'
  AND (json_extract(input_json, '$.path') LIKE '%.rs'
    OR json_extract(input_json, '$.path') LIKE '%.py'
    OR json_extract(input_json, '$.path') LIKE '%.ts'
    OR json_extract(input_json, '$.path') LIKE '%.tsx'
    OR json_extract(input_json, '$.path') LIKE '%.js'
    OR json_extract(input_json, '$.path') LIKE '%.go'
    OR json_extract(input_json, '$.path') LIKE '%.java'
    OR json_extract(input_json, '$.path') LIKE '%.kt')
  AND json_extract(input_json, '$.start_line') IS NULL
  AND json_extract(input_json, '$.end_line') IS NULL
  AND json_extract(input_json, '$.offset') IS NULL
  AND json_extract(input_json, '$.limit') IS NULL
  AND id > :since_id;

-- === Iron Law 2: edit_file on source with structural keywords ===
-- Anchor: subkind = 'iron_law_2'
-- INTENT: edit_file containing fn/class/struct/def/interface/trait should have been edit_code.
-- A markdown path is prose, not structure, so it is left out.
SELECT id, called_at, input_json
FROM tool_calls
WHERE tool_name = 'edit_file'
  AND outcome = 'success'
  AND coalesce(json_extract(input_json, '$.path'), '') NOT LIKE '%.md'
  AND (input_json LIKE '%"new_string":"%fn %'
    OR input_json LIKE '%"new_string":"%class %'
    OR input_json LIKE '%"new_string":"%struct %'
    OR input_json LIKE '%"new_string":"%def %'
    OR input_json LIKE '%"new_string":"%interface %'
    OR input_json LIKE '%"new_string":"%trait %')
  AND id > :since_id;

-- === Iron Law 3: run_command with pipe ===
-- Anchor: subkind = 'iron_law_3'
-- INTENT: piping defeats the @cmd_* buffer system
-- NOTE on self-exclusion: pika's own scan/insert queries falsely match the
-- base predicate because the SQL text passed to sqlite3 contains the pipe
-- pattern as a literal substring. Two discriminators filter those out:
--
--   1. INSTR('''%|') > 0  → the literal substring `'%|` (single-quote +
--      percent + pipe, adjacent) appears only inside SQL `LIKE '%| grep%'`
--      patterns, never in real shell commands.
--   2. INSTR('pika_observations') > 0  → only pika touches that table.
--      Catches INSERT statements that embed violation text (e.g.
--      "cargo test 2>&1 | tail -3") in notes columns; the LIKE-pipe-pattern
--      then matches the notes content, not a real pipe.
--
-- (Earlier attempt used LIKE '%''%|%' which was broken: SQL `%` between
-- '' and | is a wildcard, not a literal, so it matched any command with
-- both a `'` and a later `|` — far too broad. Use INSTR for literal
-- substring matching.)
-- False-positive class observed 2026-05-17.
SELECT id, called_at, input_json
FROM tool_calls
WHERE tool_name = 'run_command'
  AND (input_json LIKE '%| grep%'
    OR input_json LIKE '%| wc%'
    OR input_json LIKE '%| head%'
    OR input_json LIKE '%| tail%')
  AND INSTR(input_json, '''%|') = 0
  AND INSTR(input_json, 'pika_observations') = 0
  AND id > :since_id;

-- === Iron Law 4: workspace activate without restore ===
-- Anchor: subkind = 'iron_law_4'
-- INTENT: workspace activate to a non-home project must be paired with a later
--         activate back to home in the same cc_session_id. Unpaired activates
--         pollute the shared MCP server state for the next session.
-- NOTE: requires SQLite JSON1 (json_extract) and window functions (SQLite 3.25+). One pass over the
-- activates: the older NOT EXISTS form re-read the whole table for every outer row (about 100 s on
-- 300k rows and 1076 activates). A row without a cc_session_id is never paired, as before.
WITH activates AS (
    SELECT id, cc_session_id, called_at,
           json_extract(input_json, '$.path') AS target
    FROM tool_calls
    WHERE tool_name = 'workspace'
      AND json_extract(input_json, '$.action') = 'activate'
      AND id > :since_id
),
marked AS (
    SELECT id, called_at, target, cc_session_id,
           CASE WHEN cc_session_id IS NULL THEN NULL
                ELSE MAX(CASE WHEN target = :home_project THEN id END)
                     OVER (PARTITION BY cc_session_id)
           END AS last_home_id
    FROM activates
)
SELECT id, called_at, target, cc_session_id
FROM marked
WHERE target != :home_project
  AND (last_home_id IS NULL OR last_home_id < id);

-- === Tool bug candidates (judgment-based) ===
-- Anchor: kind = 'tool_bug', subkind set by Pika at write time
-- INTENT: surface candidate rows for Pika to judge. Pika decides if each is
--         a real bug, then writes pika_observations row with verdict.
SELECT id, tool_name, outcome, error_msg, output_json, called_at
FROM tool_calls
WHERE (outcome IN ('error', 'recoverable_error')
   OR LENGTH(output_json) > 100000
   OR error_msg IS NOT NULL)
  AND id > :since_id;

-- === Failed command re-run unchanged (kind='misusage', subkind='failed_command_repeat') ===
-- INTENT: a run_command that FAILED (command_exit != 0 or command_timed_out = 1; outcome stays
-- 'success' because the tool answered) and the very next run_command of the same session is the
-- identical command. The caller did not read the failure or did not change anything. NULL in
-- command_exit is "not recorded", never a failure. Pika judges each hit: a flaky test run again
-- on purpose is not a slip. Measured on one machine: 2965 failed commands, 174 re-run unchanged.
WITH r AS (
    SELECT id, called_at, cc_session_id AS s,
           json_extract(input_json, '$.command') AS c,
           (command_exit != 0 OR command_timed_out = 1) AS failed,
           ROW_NUMBER() OVER (PARTITION BY cc_session_id ORDER BY id) AS n
    FROM tool_calls
    WHERE tool_name = 'run_command'
      AND cc_session_id IS NOT NULL
      AND input_json IS NOT NULL
)
SELECT a.id, a.called_at, a.s AS cc_session_id, a.c AS command, b.id AS repeat_id
FROM r a JOIN r b ON b.s = a.s AND b.n = a.n + 1
WHERE a.failed AND b.c = a.c AND a.id > :since_id;

-- === Silent param-drop candidates (kind='misusage', subkind='silent_param_drop') ===
-- INTENT: caller passed a parameter the tool SILENTLY IGNORED on this code path — the
-- call returns outcome='success' with default/wrong content, normal-sized, no error_msg.
-- This class NEVER trips the error-gated tool-bug query above; it is the
-- read_file(offset/limit on @buffer) bug class (codescout fix shipped 2026-06-14).
--
-- Detection is two-step; STEP 2 is Pika's judgment pass, not pure SQL.
--
-- STEP 1 (this query): enumerate, per tool, the distinct top-level input keys callers
-- actually sent on successful calls. Requires SQLite JSON1 (json_each).
SELECT tc.tool_name, je.key AS input_key, COUNT(*) AS n
FROM tool_calls tc, json_each(tc.input_json) je
WHERE tc.outcome = 'success'
  AND tc.tool_name NOT LIKE 'call:%'
  AND tc.id > :since_id
GROUP BY tc.tool_name, je.key
ORDER BY tc.tool_name, n DESC;
--
-- STEP 2 (Pika judges): for each tool, compare the keys above against the tool's DECLARED
-- params (read its input_schema from codescout's tool list, or get_guide). The MCP layer
-- forwards UNDECLARED params straight into the tool's input, so a key callers send that the
-- schema does not declare — and that the code path does not consume — is a silent param-drop:
-- the tool returns default content with outcome='success'. Confirm the path ignores the key
-- (read the tool's handler), then write a pika_observations row: kind='misusage',
-- subkind='silent_param_drop', severity by blast radius (calls x wrongness), notes naming
-- the tool + ignored key. Recurrence across sessions promotes the finding to a tool_bug.

-- === Silent hollow-output candidates (kind='tool_bug', subkind='silent_hollow_output') ===
-- INTENT: flag outcome='success' calls whose output_json contains a known hollow-content
-- marker. Two known markers today — this is a closed, curated list (see Heuristic 13),
-- not a general anomaly detector. Pika's judgment pass (not pure SQL) distinguishes a
-- real bug from a legitimately-empty file by checking whether the PREVIOUS call in the
-- same cc_session_id produced the buffer being read here.
SELECT id, cc_session_id, tool_name, called_at, input_json, output_json
FROM tool_calls
WHERE outcome = 'success'
  AND (output_json LIKE '%"0 lines"%'
    OR output_json LIKE '%"heading_missing":true%'
    OR output_json LIKE '%"line_count":0%')
  AND id > :since_id;

-- === Recency rollup: lifetime vs live (Heuristic 12 / Self-Trap 6) ===
-- INTENT: a lifetime count is NOT a live signal. For each error family, split the
-- all-time total from recent activity so a since-shipped fix's flatline is visible.
-- A family whose `latest` predates a known fix is RESOLVED HISTORY, not friction.
-- Deliberately ignores :since_id — this is a whole-DB lifetime-vs-recent contrast,
-- not an incremental delta.
SELECT COALESCE(err_family,'(null)')           AS family,
       COUNT(*)                                AS lifetime,
       SUM(called_at >= date('now','-7 days')) AS last_7d,
       SUM(called_at >= date('now','-2 days')) AS last_2d,
       MAX(date(called_at))                    AS latest
FROM tool_calls
WHERE outcome IN ('error','recoverable_error')
GROUP BY err_family
ORDER BY lifetime DESC;

-- === Commit-scope: errors since a codescout BINARY build (:since_codescout_sha) ===
-- INTENT: "did codescout fix X change the error rate?" Every tool_calls row carries
-- codescout_sha (the binary's build commit) — 100% populated since the columns were
-- added. Scope to calls served at/after that sha first appears in the log. This is
-- the precise "test things after a certain commit" lens for a CODESCOUT-side fix.
SELECT COALESCE(err_family,'(null)') AS family, COUNT(*) AS n,
       MAX(date(called_at)) AS latest
FROM tool_calls
WHERE outcome IN ('error','recoverable_error')
  AND called_at >= (SELECT MIN(called_at) FROM tool_calls WHERE codescout_sha = :since_codescout_sha)
GROUP BY err_family
ORDER BY n DESC;

-- === Commit-scope: errors since a PROJECT HEAD (:since_project_sha) ===
-- INTENT: same lens, but scoping a change in the PROJECT being worked on. project_sha
-- is the project's git HEAD at call time (also 100% populated). Use this to ask "since
-- I shipped commit X in this repo, what friction remains?"
SELECT COALESCE(err_family,'(null)') AS family, COUNT(*) AS n,
       MAX(date(called_at)) AS latest
FROM tool_calls
WHERE outcome IN ('error','recoverable_error')
  AND called_at >= (SELECT MIN(called_at) FROM tool_calls WHERE project_sha = :since_project_sha)
GROUP BY err_family
ORDER BY n DESC;