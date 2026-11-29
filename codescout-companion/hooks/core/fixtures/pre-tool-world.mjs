// Builds the throw-away world of one pre-tool.json case: repos, files, the environment, and the
// step operations that touch the marker files. Shared by pre-tool.test.mjs and by the recorder that
// produced the expectations from the hook as it ran before the port. Node only (a test helper).
import { mkdirSync, writeFileSync, readdirSync, rmSync, utimesSync, chmodSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';

const R = '{ROOT}';

/** Replace the {ROOT} placeholder everywhere in a JSON value. */
export function sub(v, root) {
  return JSON.parse(JSON.stringify(v).split(R).join(root.replace(/\\/g, '\\\\')));
}

// Fixed dates make the commit hash, which a worktree refusal prints, the same on every run.
const DATE = '2020-01-01T00:00:00Z';
const git = (cwd, ...a) => execFileSync('git', ['-C', cwd, ...a], {
  stdio: 'ignore',
  env: { ...process.env, GIT_AUTHOR_DATE: DATE, GIT_COMMITTER_DATE: DATE },
});
const put = (p, c) => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, c);
};

/** Apply the `setup` list of a case under `root`. */
export function buildWorld(root, setup = []) {
  for (const d of ['cfg', 'home', 'tmp']) mkdirSync(join(root, d), { recursive: true });
  for (const s of setup) {
    if (s.git) {
      const d = join(root, s.git);
      mkdirSync(d, { recursive: true });
      git(d, 'init', '-q', '-b', 'main');
      git(d, 'config', 'user.email', 't@t');
      git(d, 'config', 'user.name', 't');
      put(join(d, 'README.md'), 'init');
      git(d, 'add', '.');
      git(d, '-c', 'commit.gpgsign=false', 'commit', '-qm', 'init');
    } else if (s.worktree) {
      mkdirSync(dirname(join(root, s.worktree)), { recursive: true });
      git(join(root, s.of), 'worktree', 'add', '-q', join(root, s.worktree), '-b', `wt-${s.worktree.replace(/\W/g, '-')}`);
    } else if (s.file) put(join(root, s.file), s.content);
    else if (s.mkdir) mkdirSync(join(root, s.mkdir), { recursive: true });
    else if (s.chmod) chmodSync(join(root, s.chmod), s.mode);
  }
}

/** The environment of a case: hermetic profile and home, markers in {root}/tmp, plus the case's own. */
export function worldEnv(root, extra = {}) {
  return sub({ CLAUDE_CONFIG_DIR: '{ROOT}/cfg', HOME: '{ROOT}/home', ...extra }, root);
}

/** The marker operations a step may carry: `clear` removes the block markers, `age` makes them old. */
export function stepOps(root, step) {
  const tmp = join(root, 'tmp');
  if (step.clear) {
    for (const f of readdirSync(tmp)) if (f.startsWith('cs-block-')) rmSync(join(tmp, f), { force: true });
  }
  if (step.age) {
    const t = new Date(Date.now() - step.age * 1000);
    for (const f of readdirSync(tmp)) if (f.startsWith('cs-block-')) utimesSync(join(tmp, f), t, t);
  }
}
