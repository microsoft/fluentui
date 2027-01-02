// From the workspace root: node .github/scripts/nx-cache/verify-declarations.js
const { spawnSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { mkdirSync, readFileSync, readdirSync, rmSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { parseTelemetry } = require('./metrics');
const { PILOT_ROOTS, sha256 } = require('./validate');

function declarationDigest(root) {
  const dist = join(root, 'dist');
  const files = readdirSync(dist, { recursive: true })
    .filter(file => /\.d\.[cm]?ts$/.test(file))
    .sort();
  if (!files.includes('index.d.ts')) {
    throw new Error(`Missing declarations for ${root}`);
  }
  return sha256(JSON.stringify(files.map(file => [file, sha256(readFileSync(join(dist, file)))])));
}

function run(phase) {
  const projects = Object.keys(PILOT_ROOTS);
  const telemetry = resolve('.nx', `declarations-${randomUUID()}.jsonl`);
  const args = ['nx', 'run-many', '-t', 'type-check', `--projects=${projects.join(',')}`, '--outputStyle=static'];
  if (phase === 'fresh') {
    args.push('--skip-nx-cache');
  }
  try {
    const { error, status } = spawnSync('yarn', args, {
      stdio: 'inherit',
      env: { ...process.env, NX_DAEMON: 'false', FLUENT_NX_TELEMETRY_FILE: telemetry },
    });
    if (error || status !== 0) {
      throw error ?? new Error(`Type checking failed (${phase}): ${status}`);
    }
    const tasks = parseTelemetry(readFileSync(telemetry, 'utf8'));
    return projects.map(project => {
      const result = tasks.find(task => task.taskId === `${project}:type-check`);
      const cached = ['local-cache', 'local-cache-kept-existing', 'remote-cache'].includes(result?.status);
      if ((!cached && result?.status !== 'success') || (phase === 'warm' && !cached) || (phase === 'fresh' && cached)) {
        throw new Error(`Unexpected ${phase} result for ${project}: ${result?.status}`);
      }
      return { project, digest: declarationDigest(PILOT_ROOTS[project]) };
    });
  } finally {
    rmSync(telemetry, { force: true });
  }
}

if (require.main === module) {
  mkdirSync('.nx', { recursive: true });
  run('prime');
  const warm = run('warm');
  const fresh = run('fresh');
  if (JSON.stringify(warm) !== JSON.stringify(fresh)) {
    throw new Error(`Warm declarations differ from --skip-nx-cache: ${JSON.stringify({ warm, fresh })}`);
  }
  console.log(JSON.stringify({ verified: warm }));
}
