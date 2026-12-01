// Code Mode arm: paste into ONE REPL script of a session whose permission mode lets code start subagents
// (not auto mode). It reads tasks.json written by `bench.py prepare`, starts one subagent per cell and run,
// and writes cm-map.json next to it for `bench.py analyze`.
//   OUT   = the bench directory (holds tasks.json)
//   ARMS  = arms of Code Mode to run: 'd' (default tools), 'g' (no symbols tools)
//   MODELS, N, TASKS = which cells
const OUT = '/path/to/bench-dir';
const ARMS = ['d', 'g'], MODELS = ['haiku', 'sonnet'], N = 4, TASKS = null; // null: every task in tasks.json
const spec = JSON.parse(await file(OUT + '/tasks.json').text());
const ids = TASKS || Object.keys(spec.tasks);
const jobs = [];
for (const t of ids) for (const arm of ARMS) for (const m of MODELS) for (let i = 1; i <= N; i++) jobs.push({ task: t, arm, model: m, i });
const map = [];
let next = 0;
const worker = async () => { while (next < jobs.length) { const j = jobs[next++];
  try { const r = await tools.Agent({ description: `bench ${j.task} ${j.arm} ${j.model[0]}${j.i}`, model: j.model, subagent_type: 'general-purpose', prompt: spec.prompts[j.arm][j.task] });
        map.push({ ...j, id: r?.agentId || null }); }
  catch (e) { map.push({ ...j, id: null, error: String(e).slice(0, 120) }); } } };
await Promise.all(Array.from({ length: 16 }, worker)); // the harness allows 20 subagents at once
await write(OUT + '/cm-map.json', JSON.stringify(map));
map.filter(x => !x.id).length + ' failed of ' + map.length
// Wait for the runs to finish (their task-notifications), then: bench.py analyze --out OUT --cm OUT/cm-map.json
