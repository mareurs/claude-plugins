import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { reviewRecordPath, docCallApproves } from './review-guard.mjs';

const HOOK = join(dirname(fileURLToPath(import.meta.url)), 'review-guard.mjs');
const GIT = ['-c', 'commit.gpgsign=false', '-c', 'user.name=t', '-c', 'user.email=t@t'];
const git = (cwd, ...a) => execFileSync('git', [...GIT, ...a], { cwd, stdio: 'pipe' });

const dirs = [];
function tmp() {
  const d = realpathSync(mkdtempSync(join(tmpdir(), 'sdd-rg-')));
  dirs.push(d);
  return d;
}
function put(root, rel, text) {
  const p = join(root, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, text);
}
function repo({ config = { enforcement: 'strict', baseBranch: 'main' }, branch = 'main' } = {}) {
  const root = tmp();
  git(root, 'init', '-q', '-b', branch);
  if (config) put(root, '.sdd/config.json', JSON.stringify(config));
  put(root, 'README.md', 'x\n');
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'init');
  return root;
}
function worktree(root, branch) {
  const wt = tmp();
  rmSync(wt, { recursive: true });
  git(root, 'worktree', 'add', '-q', '-b', branch, wt);
  return wt;
}
const planBranch = new Map(); // `${root}\0${feature}` -> the plan's branch
// The commit a ref names, or null.
function tip(root, ref) {
  try {
    return execFileSync('git', ['rev-parse', '--verify', '-q', ref], { cwd: root, stdio: 'pipe' }).toString().trim() || null;
  } catch {
    return null;
  }
}

function addActivePlan(root, name, branch, feature) {
  planBranch.set(`${root}\0${feature || name}`, branch);
  put(root, `docs/superpowers/specs/2026-11-05-${name}-design.md`, '---\nstatus: approved\n---\nspec\n');
  put(root, `docs/superpowers/plans/2026-11-05-${name}.md`,
    `---\nstatus: approved\n${branch ? `branch: ${branch}\n` : ''}${feature ? `feature: ${feature}\n` : ''}---\n**Spec:** docs/superpowers/specs/2026-11-05-${name}-design.md\n`);
}
function record(root, feature, text) {
  if (text === undefined) {
    const b = planBranch.get(`${root}\0${feature}`);
    text = JSON.stringify({ feature, date: '2026-11-05', head: b ? tip(root, `refs/heads/${b}`) : null });
  }
  put(root, `.git/sdd/approvals/${feature}.review.json`, text);
}
function run(payload, raw) {
  const r = spawnSync('node', [HOOK], { input: raw ?? JSON.stringify(payload), encoding: 'utf8' });
  assert.equal(r.status, 0);
  return r.stdout;
}
const bash = (cwd, command, tool_name = 'Bash', extra = {}) => ({ cwd, tool_name, tool_input: { command, ...extra } });
const parse = (s) => JSON.parse(s).hookSpecificOutput;

after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

test('reviewRecordPath is <commonDir>/sdd/approvals/<feature>.review.json', () => {
  assert.equal(reviewRecordPath('/r/.git', 'auth'), join('/r/.git', 'sdd', 'approvals', 'auth.review.json'));
});

test('no config, bad stdin, non-bash tool: silent', () => {
  const root = repo({ config: null });
  assert.equal(run(bash(root, 'git commit -m x')), '');
  assert.equal(run(null, 'not json'), '');
  assert.equal(run(null, ''), '');
  const r2 = repo();
  assert.equal(run({ cwd: r2, tool_name: 'Read', tool_input: { command: 'git commit' } }), '');
});

test('commit on a feature branch (worktree) passes', () => {
  const root = repo();
  addActivePlan(root, 'a', 'feat/x');
  const wt = worktree(root, 'feat/x');
  assert.equal(run(bash(wt, 'git commit -m x')), '');
});

test('commit on base: one active plan, record required', () => {
  const root = repo();
  addActivePlan(root, 'a');
  const out = parse(run(bash(root, 'git commit -m x')));
  assert.equal(out.permissionDecision, 'deny');
  assert.match(out.permissionDecisionReason, /\/sdd:approve review a\b/);
  record(root, 'a');
  assert.equal(run(bash(root, 'git commit -m x')), '');
});

test('a record that is not valid JSON does not count', () => {
  const root = repo();
  addActivePlan(root, 'a');
  record(root, 'a', 'not json');
  assert.equal(parse(run(bash(root, 'git commit -m x'))).permissionDecision, 'deny');
});

test('feature name: frontmatter feature wins over the spec path', () => {
  const root = repo();
  addActivePlan(root, 'a', undefined, 'login');
  const out = parse(run(bash(root, 'git commit -m x')));
  assert.match(out.permissionDecisionReason, /\/sdd:approve review login\b/);
});

test('commit on base with two active plans: deny naming the review of each', () => {
  const root = repo();
  addActivePlan(root, 'a', 'feat/a');
  addActivePlan(root, 'b', 'feat/b');
  const out = parse(run(bash(root, 'git commit -m x')));
  assert.equal(out.permissionDecision, 'deny');
  assert.equal(out.permissionDecisionReason, 'A commit on main needs a valid review approval for each active plan, and a, b have none: ' +
    'ask the user to run /sdd:approve review a and /sdd:approve review b.');
});

test('no active plan: nothing to review, commit on base passes', () => {
  const root = repo();
  assert.equal(run(bash(root, 'git commit -m x')), '');
});

// sdd-flow step 5 relies on this pair: commit spec and plan while the plan is still a draft,
// because after /sdd:approve plan (and before any branch: exists) the same commit is denied.
test('a DRAFT plan on base: the commit of spec and plan passes', () => {
  const root = repo();
  put(root, 'docs/superpowers/specs/2026-11-05-a-design.md', '---\nstatus: approved\n---\nspec\n');
  put(root, 'docs/superpowers/plans/2026-11-05-a.md',
    '---\nstatus: draft\n---\n**Spec:** docs/superpowers/specs/2026-11-05-a-design.md\n');
  assert.equal(run(bash(root, 'git commit -m x')), '');
});

test('an ACTIVE plan without branch: on base, no record: the commit is denied', () => {
  const root = repo();
  addActivePlan(root, 'a');
  const out = parse(run(bash(root, 'git commit -m x')));
  assert.equal(out.permissionDecision, 'deny');
  assert.match(out.permissionDecisionReason, /\/sdd:approve review a\b/);
});

test('gh pr create from the feature branch needs the record', () => {
  const root = repo();
  addActivePlan(root, 'a', 'feat/x');
  addActivePlan(root, 'b', 'feat/y');
  const wt = worktree(root, 'feat/x');
  const out = parse(run(bash(wt, 'gh pr create --fill')));
  assert.equal(out.permissionDecision, 'deny');
  assert.match(out.permissionDecisionReason, /review a\b/);
  record(root, 'a');
  assert.equal(run(bash(wt, 'gh pr create --fill')), '');
  assert.equal(run(bash(wt, 'gh pr merge 12')), '');
  rmSync(join(root, '.git/sdd/approvals/a.review.json'));
  assert.equal(parse(run(bash(wt, 'gh pr merge 12'))).permissionDecision, 'deny');
});

test('push: to base is gated, without a ref from a feature branch passes', () => {
  const root = repo();
  addActivePlan(root, 'a', 'feat/x');
  const wt = worktree(root, 'feat/x');
  assert.equal(parse(run(bash(wt, 'git push origin main'))).permissionDecision, 'deny');
  assert.equal(parse(run(bash(wt, 'git push origin HEAD:main'))).permissionDecision, 'deny');
  assert.equal(run(bash(wt, 'git push')), '');
  assert.equal(run(bash(wt, 'git push origin feat/x')), '');
  assert.equal(parse(run(bash(root, 'git push'))).permissionDecision, 'deny');
  record(root, 'a');
  assert.equal(run(bash(wt, 'git push origin main')), '');
});

test('push: a redirect is no ref, so a push without a ref from the base stays gated', () => {
  const root = repo();
  addActivePlan(root, 'a', 'feat/a');
  for (const command of ['git push origin 2>&1 | tail', 'git push origin > log.txt', 'git push origin >/dev/null 2>&1', 'git push 2>&1']) {
    assert.match(run(bash(root, command)), /"deny"/, command);
  }
});

test('detached HEAD commit passes', () => {
  const root = repo();
  addActivePlan(root, 'a');
  git(root, 'checkout', '-q', '--detach');
  assert.equal(run(bash(root, 'git commit -m x')), '');
});

test('merge on base: the plan whose branch is the source decides', () => {
  const root = repo();
  git(root, 'branch', 'feat/a');
  git(root, 'branch', 'feat/b');
  addActivePlan(root, 'a', 'feat/a');
  addActivePlan(root, 'b', 'feat/b');
  record(root, 'a');
  const out = parse(run(bash(root, 'git merge feat/b')));
  assert.equal(out.permissionDecision, 'deny');
  assert.match(out.permissionDecisionReason, /review b\b/);
  assert.equal(run(bash(root, 'git merge feat/a')), '');
  record(root, 'b');
  assert.equal(run(bash(root, 'git merge feat/b')), '');
  // no branch match and two plans: no approval can release it before a plan names the branch
  const other = parse(run(bash(root, 'git merge feat/zzz')));
  assert.match(other.permissionDecisionReason, /name the feature branch you integrate, never main, in its `branch:`\. Then/);
  const pr = parse(run(bash(root, 'gh pr merge 1')));
  assert.match(pr.permissionDecisionReason, /in its `branch:` \(run `gh` on that branch\)\. Then/);
});

test('commit on base with several plans: a deleted branch and a moved tip keep their own words', () => {
  const root = repo();
  for (const f of ['a', 'b', 'c']) {
    git(root, 'branch', `feat/${f}`);
    addActivePlan(root, f, `feat/${f}`);
  }
  record(root, 'b');
  record(root, 'c');
  git(root, 'branch', '-D', 'feat/b');
  git(root, 'checkout', '-q', 'feat/c');
  git(root, 'commit', '-q', '--allow-empty', '-m', 'later');
  git(root, 'checkout', '-q', 'main');
  const reason = parse(run(bash(root, 'git commit -m x'))).permissionDecisionReason;
  assert.match(reason, /^A commit on main needs [^.]*, and a has none: ask the user to run \/sdd:approve review a\. /);
  assert.match(reason, /feat\/b .*cannot be read.*\/sdd:approve done b;/);
  assert.match(reason, /Commits were added to feat\/c .*\/sdd:approve review c\.$/);
  record(root, 'a');
  assert.match(parse(run(bash(root, 'git commit -m x'))).permissionDecisionReason, /^A commit on main needs a valid review approval for each active plan\. /);
});

test('merge on a feature branch passes', () => {
  const root = repo();
  addActivePlan(root, 'a', 'feat/x');
  const wt = worktree(root, 'feat/x');
  assert.equal(run(bash(wt, 'git merge main')), '');
});

test('git -C <main checkout> from a feature cwd is judged on the target dir branch', () => {
  const root = repo();
  addActivePlan(root, 'a', 'feat/x');
  const wt = worktree(root, 'feat/x');
  const out = parse(run(bash(wt, `git -C ${root} commit -m x`)));
  assert.equal(out.permissionDecision, 'deny');
  // and the reverse: from main, -C into the worktree is a feature-branch commit
  assert.equal(run(bash(root, `git -C ${wt} commit -m x`)), '');
});

test('approval tampering is denied in every mode', () => {
  for (const enforcement of ['strict', 'warn']) {
    const root = repo({ config: { enforcement } });
    for (const c of ['node sdd/hooks/mark-reviewed.mjs a', 'echo {} > .git/sdd/approvals/a.review.json', 'ls "x"; mark-reviewed']) {
      assert.equal(parse(run(bash(root, c))).permissionDecision, 'deny', `${enforcement}: ${c}`);
    }
  }
});

test('mcp__codescout__run_command behaves like Bash; workspace and cwd are honoured', () => {
  const root = repo();
  addActivePlan(root, 'a', 'feat/x');
  const wt = worktree(root, 'feat/x');
  const t = 'mcp__codescout__run_command';
  assert.equal(parse(run(bash(root, 'git commit -m x', t, { workspace: root }))).permissionDecision, 'deny');
  assert.equal(run(bash(root, 'git commit -m x', t, { workspace: wt })), '');
  assert.equal(run(bash(root, 'git commit -m x', t, { workspace: dirname(wt), cwd: wt.slice(dirname(wt).length + 1) })), '');
  assert.equal(parse(run(bash(wt, 'git push origin main', 'run_command'))).permissionDecision, 'deny');
});

test('quoted git text is not an intent', () => {
  const root = repo();
  addActivePlan(root, 'a');
  assert.equal(run(bash(root, 'echo "git commit" && ls')), '');
});

test('warn mode: context with the same text, no denial', () => {
  const root = repo({ config: { enforcement: 'warn', baseBranch: 'main' } });
  addActivePlan(root, 'a');
  const out = parse(run(bash(root, 'git commit -m x')));
  assert.equal(out.permissionDecision, undefined);
  assert.match(out.additionalContext, /\/sdd:approve review a\b/);
});

test('baseBranch absent: main if it exists, else master', () => {
  const m = repo({ config: { enforcement: 'strict' } });
  addActivePlan(m, 'a');
  assert.equal(parse(run(bash(m, 'git commit -m x'))).permissionDecision, 'deny');
  const wt = worktree(m, 'feat/x');
  assert.equal(parse(run(bash(wt, 'git push origin main'))).permissionDecision, 'deny');
  assert.equal(run(bash(wt, 'git push origin master')), '');

  const ms = repo({ config: { enforcement: 'strict' }, branch: 'master' });
  addActivePlan(ms, 'a');
  assert.equal(parse(run(bash(ms, 'git commit -m x'))).permissionDecision, 'deny');
  const wt2 = worktree(ms, 'feat/x');
  assert.equal(parse(run(bash(wt2, 'git push origin master'))).permissionDecision, 'deny');
  assert.equal(run(bash(wt2, 'git push origin main')), '');
});

const OPTION1 = 'MAIN_ROOT=$(git -C "$(git rev-parse --git-common-dir)/.." rev-parse --show-toplevel)\ncd "$MAIN_ROOT"\ngit checkout main\ngit pull\ngit merge feat/x';
const denies = (o) => assert.equal(parse(o).permissionDecision, 'deny');

test('cd / checkout earlier in the command: the merge is still gated', () => {
  const root = repo();
  addActivePlan(root, 'a', 'feat/x');
  const wt = worktree(root, 'feat/x');
  denies(run(bash(wt, OPTION1)));
  denies(run(bash(wt, `cd ${root} && git merge feat/x`)));
  denies(run(bash(wt, `cd ${root} && git commit -m x`)));
  denies(run(bash(wt, 'git checkout main && git merge feat/x')));
  denies(run(bash(wt, 'git switch main; git merge --no-ff feat/x')));
  record(root, 'a');
  assert.equal(run(bash(wt, OPTION1)), '');
  assert.equal(run(bash(wt, `cd ${root} && git merge feat/x`)), '');
  assert.equal(run(bash(wt, 'git checkout main && git merge feat/x')), '');
  assert.equal(run(bash(wt, 'git switch main; git merge --no-ff feat/x')), '');
});

test('merge ref is normalised: refs/heads/ and <remote>/ prefixes', () => {
  const root = repo();
  addActivePlan(root, 'a', 'feat/a');
  addActivePlan(root, 'b', 'feat/b');
  for (const ref of ['feat/a', 'refs/heads/feat/a', 'origin/feat/a']) {
    const out = parse(run(bash(root, `git merge ${ref}`)));
    assert.equal(out.permissionDecision, 'deny', ref);
    assert.match(out.permissionDecisionReason, /review a\b/, ref);
  }
});

test('merging a plan branch from a stale cwd on that branch is gated', () => {
  const root = repo();
  addActivePlan(root, 'a', 'feat/x');
  const wt = worktree(root, 'feat/x');
  denies(run(bash(wt, 'git merge feat/x')));
});

test('merging a plan branch while known to be on another feature branch passes', () => {
  const root = repo();
  addActivePlan(root, 'a', 'feat/x');
  git(root, 'branch', 'feat/y');
  assert.equal(run(bash(root, 'git checkout feat/y && git merge feat/x')), '');
  assert.equal(run(bash(root, 'git checkout -b feat/z && git merge feat/x')), '');
  const wt = worktree(root, 'feat/w');
  assert.equal(run(bash(wt, 'git merge feat/x')), '');
});

test('checkout of a path that is not a branch does not lift the base-branch gate', () => {
  const root = repo();
  addActivePlan(root, 'a');
  denies(run(bash(root, 'git checkout README.md && git commit -m x')));
});

test('a trailing -- is a branch switch; -- with paths is a path checkout', () => {
  const root = repo();
  addActivePlan(root, 'a', 'feat/x');
  const wt = worktree(root, 'feat/x');
  denies(run(bash(wt, 'git checkout main -- && git commit -m x')));
  denies(run(bash(wt, 'git checkout main -- && git push')));
  assert.equal(run(bash(wt, 'git checkout main -- README.md && git commit -m x')), '');
});

test('tamper check is on tokens: mentions and reads pass, writes and mark-reviewed deny', () => {
  const root = repo({ config: { enforcement: 'strict' } });
  for (const c of ['git commit -m "fix mark-reviewed docs"', 'git log -- sdd/approvals', 'cat .git/sdd/approvals/a.review.json', 'echo "sdd/approvals"']) {
    assert.equal(run(bash(root, c)), '', c);
  }
  for (const c of ['echo x > .git/sdd/approvals/a.review.json', 'echo x >> .git/sdd/approvals/a.review.json',
    'echo x | tee .git/sdd/approvals/a.review.json', 'cp a .git/sdd/approvals/a.review.json',
    'rm .git/sdd/approvals/a.review.json', './scripts/mark-reviewed.sh', 'echo x >".git/sdd/approvals/a"']) {
    assert.equal(parse(run(bash(root, c))).permissionDecision, 'deny', c);
  }
});

test('shell keywords before a command word do not hide it', () => {
  const root = repo();
  addActivePlan(root, 'a');
  denies(run(bash(root, 'if true; then git commit -m x; fi')));
  denies(run(bash(root, '{ git commit -m x; }')));
  denies(run(bash(root, 'for i in 1; do git commit -m x; done')));
  denies(run(bash(root, 'echo a | xargs git commit -m x')));
});

test('N1: a checkout with paths, -- or -p is not a branch switch', () => {
  const root = repo();
  addActivePlan(root, 'a', 'feat/x');
  git(root, 'branch', 'feat/x');
  for (const c of ['git checkout feat/x -- README.md && git commit -m x', 'git checkout feat/x README.md && git commit -m x',
    'git checkout feat/x -- . && git commit -m x', 'git checkout -p feat/x && git commit -m x', 'git checkout feat/x -- . && git push']) {
    denies(run(bash(root, c)));
  }
  // a real branch switch still lifts the gate
  assert.equal(run(bash(root, 'git checkout feat/x && git commit -m x')), '');
});

test('N2: cd inside ( ) is scoped; popd restores the pushd dir', () => {
  const root = repo();
  addActivePlan(root, 'a');
  const wt = worktree(root, 'feat/w');
  denies(run(bash(root, `(cd ${wt} && git status) && git commit -m x`)));
  denies(run(bash(root, `pushd ${wt} && git status && popd && git commit -m x`)));
  assert.equal(run(bash(root, `(cd ${wt} && git commit -m x)`)), '');
  assert.equal(run(bash(root, `pushd ${wt} && git commit -m x`)), '');
});

test('N3: writers and redirects into the approval directory, including via cwd', () => {
  const root = repo({ config: { enforcement: 'strict' } });
  const ap = join(root, '.git/sdd/approvals');
  mkdirSync(ap, { recursive: true });
  for (const c of [`cd ${ap} && echo {} > a.review.json`, `sed -i s/a/b/ ${ap}/a.review.json`, `rsync x ${ap}/`,
    `truncate -s0 ${ap}/a`, `dd of=${ap}/a`, `cd ${ap} && touch a`, `(cd ${ap}; echo x >> b)`]) {
    denies(run(bash(root, c)));
  }
  assert.equal(run(bash(root, `(cd ${ap}) && echo x > out.txt`)), '');
});

test('N4: merging origin/<branch> on that branch is a remote sync; the bare branch from a stale cwd is gated', () => {
  const root = repo();
  addActivePlan(root, 'a', 'feat/x');
  const wt = worktree(root, 'feat/x');
  assert.equal(run(bash(wt, 'git merge origin/feat/x')), '');
  assert.equal(run(bash(wt, 'git merge refs/remotes/origin/feat/x')), '');
  denies(run(bash(wt, 'git merge feat/x')));
  denies(run(bash(root, 'git merge origin/feat/x')));
});

test('N5: mark-reviewed only as the command word or an interpreter script', () => {
  const root = repo({ config: { enforcement: 'strict' } });
  for (const c of ['git commit -m "mark-reviewed: fix docs"', 'git log -- sdd/scripts/mark-reviewed.mjs', 'git add sdd/scripts/mark-reviewed.mjs']) {
    assert.equal(run(bash(root, c)), '', c);
  }
  for (const c of ['node sdd/scripts/mark-reviewed.mjs', './mark-reviewed.sh', 'bash -x mark-reviewed.sh a', 'FOO=1 node mark-reviewed.mjs']) {
    denies(run(bash(root, c)));
  }
});

test('a refs/heads/<name> directory is not a branch', () => {
  const root = repo();
  addActivePlan(root, 'a');
  mkdirSync(join(root, '.git/refs/heads/feat'), { recursive: true });
  // `feat` exists only as a directory (feat/x would be a file inside it)
  denies(run(bash(root, 'git checkout feat && git commit -m x')));
});

// ---- final review I3 / I5: the record's head must be the plan branch's tip ----

// A repo whose plan for `a` owns feat/a, with one commit on feat/a ahead of main.
function reviewedRepo() {
  const root = repo();
  addActivePlan(root, 'a', 'feat/a');
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'spec and plan');
  const wt = worktree(root, 'feat/a');
  put(wt, 'src.txt', 'one\n');
  git(wt, 'add', '-A');
  git(wt, 'commit', '-q', '-m', 'feature work');
  return { root, wt };
}

test('I3: a record whose head is the current tip of the plan branch passes', () => {
  const { root, wt } = reviewedRepo();
  record(root, 'a');
  assert.equal(run(bash(root, 'git merge feat/a')), '');
  assert.equal(run(bash(wt, 'gh pr create --fill')), '');
  assert.equal(run(bash(wt, 'gh pr merge 1')), '');
  assert.equal(run(bash(wt, 'git push origin main')), '');
});

test('I3: commits added after the review approval are denied', () => {
  const { root, wt } = reviewedRepo();
  record(root, 'a');
  put(wt, 'src.txt', 'two\n');
  git(wt, 'add', '-A');
  git(wt, 'commit', '-q', '-m', 'unreviewed');
  for (const [cwd, c] of [[root, 'git merge feat/a'], [root, 'git commit -m x'], [wt, 'gh pr create --fill'], [wt, 'gh pr merge 1'], [wt, 'git push origin main']]) {
    const out = parse(run(bash(cwd, c)));
    assert.equal(out.permissionDecision, 'deny', c);
    assert.match(out.permissionDecisionReason, /after the review approval/, c);
    assert.match(out.permissionDecisionReason, /\/sdd:approve review a\b/, c);
  }
});

test('I3: a record with head null (or no head) is denied', () => {
  const { root } = reviewedRepo();
  record(root, 'a', '{"feature":"a","head":null}');
  denies(run(bash(root, 'git merge feat/a')));
  denies(run(bash(root, 'git commit -m x')));
  record(root, 'a', '{"feature":"a","date":"2026-11-05"}');
  denies(run(bash(root, 'git merge feat/a')));
});

test('I3/I2: the frontmatter commit on base is judged against the plan branch tip, not the cwd HEAD', () => {
  const { root } = reviewedRepo();
  record(root, 'a');
  // main's HEAD is behind feat/a, so it differs from record.head; the commit still passes
  assert.notEqual(tip(root, 'HEAD'), tip(root, 'refs/heads/feat/a'));
  put(root, 'docs/superpowers/plans/2026-11-05-a.md', '---\nstatus: approved\nbranch: feat/a\napproved: 2026-11-05\n---\n**Spec:** docs/superpowers/specs/2026-11-05-a-design.md\n');
  assert.equal(run(bash(root, 'git add docs && git commit -m "docs: approval frontmatter"')), '');
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'docs: approval frontmatter');
  // after that commit the merge still passes (feat/a has not moved)
  assert.equal(run(bash(root, 'git merge feat/a')), '');
});

test('I3: a plan with no branch: only the record existence is checked', () => {
  const root = repo();
  addActivePlan(root, 'a');
  record(root, 'a', '{"feature":"a","head":null}');
  assert.equal(run(bash(root, 'git commit -m x')), '');
});

test('I3: a record from an earlier use of the slug does not cover a branch that moved on', () => {
  const { root } = reviewedRepo();
  record(root, 'a', JSON.stringify({ feature: 'a', head: tip(root, 'refs/heads/main') }));
  denies(run(bash(root, 'git merge feat/a')));
});

test('I5: a commit on base with several active plans passes when every one has a valid record', () => {
  const root = repo();
  git(root, 'branch', 'feat/a');
  git(root, 'branch', 'feat/b');
  addActivePlan(root, 'a', 'feat/a');
  addActivePlan(root, 'b', 'feat/b');
  record(root, 'a');
  // one record missing: still denied, naming the features
  const out = parse(run(bash(root, 'git commit -m x')));
  assert.equal(out.permissionDecision, 'deny');
  assert.match(out.permissionDecisionReason, /and b has none: .*review b\./);
  record(root, 'b');
  assert.equal(run(bash(root, 'git commit -m x')), '');
  assert.equal(run(bash(root, 'git push')), '');
  // feat/b moves on after its record: denied again
  put(root, 'x.txt', 'x\n');
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'move');
  git(root, 'branch', '-f', 'feat/b', 'HEAD');
  denies(run(bash(root, 'git commit -m x')));
});

test('merge on base: the remote copy of the base passes, and nothing else beside it', () => {
  const root = repo();
  for (const b of ['feat/a', 'feat/b', 'feat/main', 'up/main']) git(root, 'branch', b);
  for (const r of ['origin/main', 'origin/feat/main', 'up/main']) git(root, 'update-ref', `refs/remotes/${r}`, 'HEAD');
  const denied = (command) => assert.equal(parse(run(bash(root, command))).permissionDecision, 'deny', command);
  const passes = (command) => assert.equal(run(bash(root, command)), '', command);
  const syncs = ['git merge origin/main', 'git merge --ff-only origin/main 2>&1 | tail -3', 'git merge --no-edit -m x refs/remotes/origin/main'];
  addActivePlan(root, 'a', 'feat/a');
  for (const command of syncs) passes(command);
  addActivePlan(root, 'b', 'feat/b');
  for (const command of syncs) passes(command);
  denied('git merge origin/main feat/a'); // both are merged
  denied('git merge origin/main && git merge feat/a');
  denied('git merge feat/main'); // a local branch
  denied('git merge up/main'); // git takes the local branch before the remote copy
  denied('git merge origin/feat/main');
  denied('git merge gone/main'); // no such remote copy
  denied('git merge');
});

test('a plan whose branch is the base does not stand for the other active plans', () => {
  const root = repo();
  git(root, 'branch', 'feat/b');
  addActivePlan(root, 'a', 'main');
  record(root, 'a');
  assert.equal(run(bash(root, 'git commit -m x')), '', 'the only active plan: its own record decides');
  addActivePlan(root, 'b', 'feat/b');
  for (const command of ['git commit -m x', 'git push', 'git push origin main']) {
    const out = parse(run(bash(root, command)));
    assert.equal(out.permissionDecision, 'deny', command);
    assert.match(out.permissionDecisionReason, /sdd:approve review b/, command);
  }
  const merge = parse(run(bash(root, 'git merge feat/other')));
  assert.match(merge.permissionDecisionReason, /never main/);
  record(root, 'b');
  assert.equal(run(bash(root, 'git commit -m x')), '', 'each plan has a valid record');
  assert.equal(run(bash(root, 'git merge feat/b')), '', 'the plan of the merged branch decides');
});

test('I3: a plan branch that cannot be read is denied, naming /sdd:approve done', () => {
  const root = repo();
  addActivePlan(root, 'a', 'feat/gone');
  record(root, 'a', JSON.stringify({ feature: 'a', head: tip(root, 'HEAD') }));
  const out = parse(run(bash(root, 'git commit -m x')));
  assert.equal(out.permissionDecision, 'deny');
  assert.match(out.permissionDecisionReason, /cannot be read.*\/sdd:approve done a\b/);
});

const UPDATE = (patch) => JSON.stringify({ action: 'update', id: 'x', patch });
for (const [name, command, want] of [
  ['inline JSON', `codescout call doc '${UPDATE({ status: 'approved' })}'`, true],
  ['the approved key', `cd /tmp && ~/.cargo/bin/codescout call doc '${UPDATE({ extra: { approved: '2026-12-26' } })}'`, true],
  ['arguments in a heredoc', `codescout call doc - <<'EOF'\n${UPDATE({ status: 'Approved' })}\nEOF`, true],
  ['a body with frontmatter', `codescout call doc '${UPDATE({})}' --text /patch/body - <<'EOF'\n---\nstatus: approved\n---\nx\nEOF\necho ok`, true],
  ['a shell variable in the arguments', `codescout call doc "{\\"action\\":\\"update\\",\\"id\\":$ID,\\"patch\\":{\\"status\\":\\"approved\\"}}"`, true],
  ['a filter', `codescout call doc '{"action":"find","filter":{"status":{"eq":"approved"}}}'`, false],
  ['another status', `codescout call doc '${UPDATE({ status: 'done' })}'`, false],
  ['prose that quotes the field', `codescout call doc '${UPDATE({ body: 'then `status: approved` is set' })}'`, false],
  ['a note event', `codescout call doc '{"action":"event_create","id":"x","event":{"kind":"note","payload":{"text":"approved by the user"}}}'`, false],
  ['another command that quotes the call', `echo "codescout call doc '{}'" && grep '"status":"approved"' x`, false],
]) {
  test(`docCallApproves: ${name}`, () => assert.equal(docCallApproves(command, '/tmp'), want));
}
test('docCallApproves reads an @file from the directory of the command', () => {
  const root = tmp();
  put(root, 'a/args.json', UPDATE({ status: 'approved' }));
  assert.equal(docCallApproves('cd a && codescout call doc @args.json', root), true);
});
test('a doc call that approves is denied in warn mode too, and passes with no sdd config', () => {
  const command = `codescout call doc '${UPDATE({ status: 'approved' })}'`;
  for (const [config, denied] of [[{ enforcement: 'warn', baseBranch: 'main' }, true], [null, false]]) {
    const root = repo({ config });
    const r = run({ tool_name: 'mcp__codescout__run_command', tool_input: { command }, cwd: root });
    assert.equal(/"permissionDecision":\s*"deny"/.test(r), denied);
  }
});
