// Code Mode arm: paste into ONE REPL script of a session whose permission mode lets code start subagents
// (not auto mode). It reads tasks.json written by `bench.py prepare`, starts the subagents in waves of 16
// (the harness allows 20 at once; Agent returns at launch, so a wave ends when every subagent's meta file says finished).
// Each subagent is named 'bench <dir name> <task> <arm> <m><i>', so `bench.py analyze --out OUT --scan` finds the runs
// even if this script is stopped (a script lives 10 minutes: pass a few tasks per script).
const OUT = '/path/to/bench-dir';
const TAG = OUT.split('/').filter(Boolean).pop();
const TASKS = ['S1', 'S2'], ARMS = ['d', 'g'], MODELS = ['haiku', 'sonnet'], N = 3, WAVE = 16;
const spec = JSON.parse(await file(OUT + '/tasks.json').text());
const jobs = [];
for (const t of TASKS) for (const arm of ARMS) for (const m of MODELS) for (let i = 1; i <= N; i++) jobs.push({ task: t, arm, model: m, i });
const unfinished = async (ids) => {
  const paths = (await $`ls ~/.claude*/projects/*/*/subagents/agent-*.meta.json`.nothrow().text()).split('\n').filter(p => ids.some(id => p.includes(id)));
  if (paths.length < ids.length) return ids.length - paths.length + 1; // a meta file not there yet
  return (await $`grep -L '"finished":true' ${paths}`.nothrow().text()).split('\n').filter(Boolean).length;
};
let launched = 0, failed = 0;
for (let s = 0; s < jobs.length; s += WAVE) {
  const ids = (await Promise.all(jobs.slice(s, s + WAVE).map(async j => {
    try { const r = await tools.Agent({ description: `bench ${TAG} ${j.task} ${j.arm} ${j.model[0]}${j.i}`, model: j.model, subagent_type: 'general-purpose', prompt: spec.prompts[j.arm][j.task].replaceAll('{WORK}', `${OUT}/work/${j.task}.${j.arm}.${j.model}.${j.i}`) });
          return r?.agentId || null; } catch (e) { return null; } }))).filter(Boolean);
  launched += ids.length; failed += Math.min(WAVE, jobs.length - s) - ids.length;
  const t0 = Date.now();
  while (Date.now() - t0 < 240000 && await unfinished(ids) > 0) await sleep(8000);
}
launched + ' started, ' + failed + ' refused'
// Then: bench.py analyze --out OUT --scan
