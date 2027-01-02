'use strict';

const { appendFileSync, existsSync, mkdirSync, readFileSync } = require('node:fs');
const { dirname, join } = require('node:path');

const VALID_MODES = new Set(['read-only', 'record', 'telemetry-only']);

function parseTelemetry(jsonl) {
  if (typeof jsonl !== 'string') {
    throw new Error('Telemetry payload must be a string');
  }
  const records = [];
  const lines = jsonl.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) {
      continue;
    }
    let parsed;
    try {
      parsed = JSON.parse(line);
    } catch (error) {
      throw new Error(`Invalid telemetry JSON on line ${i + 1}: ${error.message}`);
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error(`Invalid telemetry record on line ${i + 1}: expected JSON object`);
    }
    records.push(parsed);
  }
  return records;
}

// Concurrent tasks contribute their overlapping wall time only once per class.
function wallSeconds(tasks) {
  const intervals = tasks
    .filter(task => Number.isFinite(task.startTime) && Number.isFinite(task.endTime) && task.endTime >= task.startTime)
    .sort((a, b) => a.startTime - b.startTime);
  let end = -Infinity;
  let ms = 0;
  for (const task of intervals) {
    const start = Math.max(end, task.startTime);
    if (task.endTime > start) {
      ms += task.endTime - start;
      end = task.endTime;
    }
  }
  return ms / 1000;
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

function summarize(jsonl, stats = null, { jobLabel = '', mode } = {}) {
  const tasks = parseTelemetry(jsonl);

  const remoteCacheTasks = tasks.filter(task => task.status === 'remote-cache');
  const localCacheTasks = tasks.filter(
    task => task.status === 'local-cache' || task.status === 'local-cache-kept-existing',
  );
  const executedSuccessTasks = tasks.filter(task => task.status === 'success');
  const executedFailureTasks = tasks.filter(task => task.status === 'failure');
  const executedTasks = [...executedSuccessTasks, ...executedFailureTasks];
  const restoredTasks = [...remoteCacheTasks, ...localCacheTasks];

  const executedHashes = executedTasks
    .map(task => task.hash)
    .filter(hash => typeof hash === 'string' && hash.length > 0);
  const uniqueExecutedHashes = new Set(executedHashes).size;
  const duplicateExecutions = executedHashes.length - uniqueExecutedHashes;

  const hasStats = Boolean(stats && typeof stats === 'object' && !Array.isArray(stats));
  const effectiveMode = mode || (hasStats ? 'read-only' : 'telemetry-only');
  if (!VALID_MODES.has(effectiveMode)) {
    throw new Error(`Invalid metrics mode: ${effectiveMode}`);
  }

  const restoredBytes = hasStats ? Number(stats.restoredBytes ?? stats.bytesRestored ?? 0) : null;
  const restoredMiB = restoredBytes === null ? null : round2(restoredBytes / (1024 * 1024));
  const remoteRetrieveMs = hasStats ? Number(stats.remoteRetrieveMs ?? 0) : null;
  const remoteRetrieveSeconds = remoteRetrieveMs === null ? null : round1(remoteRetrieveMs / 1000);

  return {
    jobLabel: jobLabel || null,
    mode: effectiveMode,
    totalTasks: tasks.length,
    remoteCacheHits: remoteCacheTasks.length,
    localCacheHits: localCacheTasks.length,
    executedSuccess: executedSuccessTasks.length,
    executedFailure: executedFailureTasks.length,
    otherTasks:
      tasks.length -
      remoteCacheTasks.length -
      localCacheTasks.length -
      executedSuccessTasks.length -
      executedFailureTasks.length,
    uniqueExecutedHashes,
    duplicateExecutions,
    observedTaskDurationSeconds: round1(wallSeconds(tasks)),
    observedRestoredDurationSeconds: round1(wallSeconds(restoredTasks)),
    observedExecutedDurationSeconds: round1(wallSeconds(executedTasks)),
    serverStatsAvailable: hasStats,
    serverRemoteHits: hasStats ? Number(stats.remoteHits ?? stats.hits ?? 0) : null,
    misses: hasStats ? Number(stats.misses ?? 0) : null,
    rejected: hasStats ? Number(stats.rejected ?? 0) : null,
    failures: hasStats ? Number(stats.failures ?? 0) : null,
    circuitSkips: hasStats ? Number(stats.circuitSkips ?? 0) : null,
    restoredBytes,
    restoredMiB,
    remoteRetrieveMs,
    remoteRetrieveSeconds,
    recordedCandidates: hasStats ? Number(stats.recordedCandidates ?? stats.staged ?? 0) : null,
    recordedRejected: hasStats ? Number(stats.recordedRejected ?? 0) : null,
    readOnlyPutRejected: hasStats ? Number(stats.readOnlyPutRejected ?? 0) : null,
    circuitOpen: hasStats ? Boolean(stats.circuitOpen) : null,
  };
}

function markdown(metrics) {
  const heading = metrics.jobLabel
    ? `### Nx cache — ${metrics.jobLabel} (\`${metrics.mode}\`)`
    : `### Nx cache (\`${metrics.mode}\`)`;

  const rows = [
    ['Remote cache hits', String(metrics.remoteCacheHits)],
    ['Local cache hits', String(metrics.localCacheHits)],
    ['Fresh executions (success)', String(metrics.executedSuccess)],
    ['Failed tasks', String(metrics.executedFailure)],
    ['Unique executed hashes (duplicates)', `${metrics.uniqueExecutedHashes} (${metrics.duplicateExecutions})`],
    [
      'Observed task duration',
      `${metrics.observedTaskDurationSeconds}s (executing: ${metrics.observedExecutedDurationSeconds}s, Nx post-fetch: ${metrics.observedRestoredDurationSeconds}s)`,
    ],
  ];

  if (metrics.serverStatsAvailable) {
    rows.push(
      ['Server misses', String(metrics.misses)],
      ['Server rejected', String(metrics.rejected)],
      ['Server failures', String(metrics.failures)],
      ['Circuit skips', String(metrics.circuitSkips)],
      ['Server remote retrieval time (cumulative)', `${metrics.remoteRetrieveSeconds}s`],
      ['Restored volume', `${metrics.restoredMiB.toFixed(2)} MiB`],
    );
    if (metrics.mode === 'record' || metrics.recordedCandidates > 0 || metrics.recordedRejected > 0) {
      rows.push(
        ['Recorded candidates', String(metrics.recordedCandidates)],
        ['Recorded rejected', String(metrics.recordedRejected)],
      );
    }
  } else {
    rows.push(['Server stats', 'Not collected (telemetry-only)']);
  }

  return [
    heading,
    '',
    '| Metric | Value |',
    '| --- | --- |',
    ...rows.map(([label, value]) => `| ${label} | ${value} |`),
    '',
  ].join('\n');
}

function parseCliArgs(argv, env = process.env) {
  const opts = {
    telemetryFile: env.FLUENT_NX_TELEMETRY_FILE || '',
    statsFile:
      env.FLUENT_NX_CACHE_STATS_FILE || (env.FLUENT_NX_CACHE_DIR ? join(env.FLUENT_NX_CACHE_DIR, 'stats.json') : ''),
    jobLabel: '',
    mode: '',
    summaryFile: '',
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) {
      throw new Error(`Unexpected positional argument: ${arg}`);
    }
    const eqIndex = arg.indexOf('=');
    const flag = eqIndex === -1 ? arg : arg.slice(0, eqIndex);
    let value;
    if (eqIndex !== -1) {
      value = arg.slice(eqIndex + 1);
    } else {
      if (i + 1 >= argv.length) {
        throw new Error(`Missing value for ${flag}`);
      }
      value = argv[++i];
    }

    switch (flag) {
      case '--telemetry-file':
        opts.telemetryFile = value;
        break;
      case '--stats-file':
        opts.statsFile = value;
        break;
      case '--job-label':
        opts.jobLabel = value;
        break;
      case '--mode':
        opts.mode = value;
        break;
      case '--summary-file':
        opts.summaryFile = value;
        break;
      default:
        throw new Error(`Unknown CLI flag: ${flag}`);
    }
  }

  return opts;
}

function main(argv = process.argv.slice(2)) {
  const opts = parseCliArgs(argv, process.env);
  if (!opts.telemetryFile) {
    throw new Error('Missing --telemetry-file');
  }
  const telemetryContent = readFileSync(opts.telemetryFile, 'utf8');

  let stats = null;
  if (opts.statsFile && existsSync(opts.statsFile)) {
    stats = JSON.parse(readFileSync(opts.statsFile, 'utf8'));
  }

  const metrics = summarize(telemetryContent, stats, {
    jobLabel: opts.jobLabel,
    mode: opts.mode || undefined,
  });
  const output = markdown(metrics);

  const summaryTarget = opts.summaryFile || process.env.GITHUB_STEP_SUMMARY || '';
  if (summaryTarget) {
    mkdirSync(dirname(summaryTarget), { recursive: true });
    appendFileSync(summaryTarget, output, 'utf8');
  } else {
    process.stdout.write(output);
  }
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { markdown, parseCliArgs, parseTelemetry, summarize };
