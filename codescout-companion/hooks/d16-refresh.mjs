#!/usr/bin/env node
// Detached helper of session-start.mjs: runs the tracker-hygiene D16 detector and stores its rows,
// so the next session start can name stale collections without paying the detector's ~3 s.
//
// usage: d16-refresh.mjs SCRIPT REPO OUT_FILE
//   SCRIPT    path of skills/tracker-hygiene/d16_collections.py
//   REPO      the repository root the detector reads
//   OUT_FILE  the cache: {"day":"YYYY-MM-DD","rows":[...]}, written atomically (tmp + rename)
//
// The detector exits 1 when it lists a collection and 0 when it lists none; both are answers. Any
// other exit, a timeout or output that is not JSON leaves the old cache as it was.
import { spawnSync } from 'node:child_process';
import { renameSync, writeFileSync } from 'node:fs';

const [script, repo, out] = process.argv.slice(2);
if (!script || !repo || !out) process.exit(2);

const run = spawnSync('python3', [script, repo, '--json'], { encoding: 'utf8', timeout: 120_000 });
if (run.error || (run.status !== 0 && run.status !== 1)) process.exit(1);

let rows;
try {
  rows = JSON.parse(run.stdout || '[]');
} catch {
  process.exit(1);
}
if (!Array.isArray(rows)) process.exit(1);

const now = new Date();
const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const tmp = `${out}.${process.pid}.tmp`;
try {
  writeFileSync(tmp, JSON.stringify({ day, rows }));
  renameSync(tmp, out);
} catch {
  process.exit(1);
}
