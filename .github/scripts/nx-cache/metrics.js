const { appendFileSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

function parseTelemetry(jsonl) {
  return jsonl
    .split('\n')
    .filter(Boolean)
    .map(line => JSON.parse(line));
}

// Concurrent tasks contribute their overlapping wall time only once per class.
function wallSeconds(tasks) {
  const intervals = tasks
    .filter(task => Number.isFinite(task.startTime) && Number.isFinite(task.endTime))
    .sort((a, b) => a.startTime - b.startTime);
  let end = 0;
  let ms = 0;
  for (const task of intervals) {
    ms += Math.max(0, task.endTime - Math.max(end, task.startTime));
    end = Math.max(end, task.endTime);
  }
  return ms / 1000;
}

function summarize(jsonl, stats) {
  const tasks = parseTelemetry(jsonl);
  const executed = tasks.filter(task => task.status === 'success' || task.status === 'failure');
  const hashes = executed.map(task => task.hash).filter(Boolean);
  const uniqueExecutedHashes = new Set(hashes).size;
  const restored = tasks.filter(task =>
    ['remote-cache', 'local-cache', 'local-cache-kept-existing'].includes(task.status),
  );
  return {
    uniqueExecutedHashes,
    duplicateExecutions: hashes.length - uniqueExecutedHashes,
    hits: stats.hits,
    misses: stats.misses,
    bytesRestored: stats.bytesRestored,
    restoredWallSeconds: wallSeconds(restored),
    executedWallSeconds: wallSeconds(executed),
    staged: stats.staged,
    failures: stats.failures,
    circuitSkips: stats.circuitSkips,
  };
}

function markdown(metrics) {
  return [
    '### Nx cache',
    '',
    `Executed ${metrics.uniqueExecutedHashes} unique hashes (${metrics.duplicateExecutions} duplicate executions).`,
    `Loopback: ${metrics.hits} hits, ${metrics.misses} misses, ${metrics.bytesRestored} bytes restored.`,
    `Wall time: ${metrics.restoredWallSeconds}s restoring, ${metrics.executedWallSeconds}s executing.`,
    '',
  ].join('\n');
}

if (require.main === module) {
  const dir = process.env.FLUENT_NX_CACHE_DIR;
  const metrics = summarize(
    readFileSync(process.env.FLUENT_NX_TELEMETRY_FILE, 'utf8'),
    JSON.parse(readFileSync(join(dir, 'stats.json'), 'utf8')),
  );
  writeFileSync(join(dir, 'metrics.json'), JSON.stringify(metrics));
  console.log(JSON.stringify(metrics));
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown(metrics));
  }
}

module.exports = { markdown, parseTelemetry, summarize };
