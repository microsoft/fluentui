'use strict';

const { mkdir, readdir, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { parseTelemetry } = require('./metrics');
const {
  HASH,
  MAX_BYTES,
  POLICY_VERSION,
  cacheKeys,
  getTaskPolicy,
  loadPolicyManifest,
  parsePrivateKey,
  readBounded,
  readResponse,
  sha256,
  signManifest,
  validateAndNormalizeArchive,
  validatePlatform,
} = require('./validate');

const DEFAULT_MAX_TOTAL_BYTES = 512 * 1024 * 1024;
const DEFAULT_MAX_CANDIDATES = 500;
const DEFAULT_MAX_CONCURRENCY = 4;
const TELEMETRY_LIMIT = 32 * 1024 * 1024;
const CACHE_HIT_STATUSES = new Set(['remote-cache', 'local-cache', 'local-cache-kept-existing']);

function compareAscii(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function parsePositiveInt(value, flagName) {
  if (!/^\d+$/.test(String(value))) {
    throw new Error(`Invalid integer for ${flagName}: ${value}`);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new Error(`Expected positive integer for ${flagName}: ${value}`);
  }
  return parsed;
}

async function runWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;
  let firstError = null;

  async function loop() {
    while (!firstError && nextIndex < items.length) {
      const current = nextIndex++;
      try {
        results[current] = await worker(items[current], current);
      } catch (error) {
        if (!firstError) {
          firstError = error;
        }
        return;
      }
    }
  }

  const workerCount = Math.min(concurrency, items.length);
  await Promise.all(Array.from({ length: workerCount }, () => loop()));
  if (firstError) {
    throw firstError;
  }
  return results;
}

async function loadValidatedTelemetry(telemetryFile) {
  const raw = await readBounded(telemetryFile, TELEMETRY_LIMIT);
  const records = parseTelemetry(raw.toString('utf8'));
  const seenHashToTask = new Map();
  const successfulByHash = new Map();
  let cacheHitTasks = 0;
  let failedTasks = 0;

  for (const record of records) {
    const { hash, status, taskId, project, target } = record;
    if (typeof taskId !== 'string' || !taskId || typeof status !== 'string' || !status) {
      throw new Error('Corrupt telemetry record: missing taskId or status');
    }
    if (hash !== null && hash !== undefined && typeof hash !== 'string') {
      throw new Error(`Corrupt telemetry record for ${taskId}: invalid hash type`);
    }

    if (typeof hash === 'string' && HASH.test(hash)) {
      if (seenHashToTask.has(hash) && seenHashToTask.get(hash) !== taskId) {
        throw new Error(`Ambiguous task hash ${hash}: ${seenHashToTask.get(hash)} vs ${taskId}`);
      }
      seenHashToTask.set(hash, taskId);
    }

    if (CACHE_HIT_STATUSES.has(status)) {
      cacheHitTasks++;
      continue;
    }
    if (status === 'failure') {
      failedTasks++;
      continue;
    }
    if (status !== 'success') {
      continue;
    }

    if (typeof hash !== 'string' || !HASH.test(hash)) {
      throw new Error(`Invalid task hash in telemetry for ${taskId}`);
    }
    if (typeof project !== 'string' || typeof target !== 'string' || taskId !== `${project}:${target}`) {
      throw new Error(`Inconsistent task identity for ${taskId}`);
    }
    if (!successfulByHash.has(hash)) {
      successfulByHash.set(hash, { taskId, record });
    }
  }

  return {
    successfulByHash,
    totalTasks: records.length,
    cacheHitTasks,
    failedTasks,
  };
}

async function createOnly(putObject, key, body) {
  const result = await putObject(key, body, { 'If-None-Match': '*' });
  if (result?.status === 409 || result?.status === 412) {
    if (result.existingDigest !== sha256(body)) {
      throw new Error(`Digest conflict for ${key}`);
    }
  } else if (result?.status && (result.status < 200 || result.status >= 300)) {
    throw new Error(`Cache upload failed: ${result.status}`);
  }
}

async function stageFilterCandidates({
  recordDir,
  telemetryFile = join(recordDir, 'tasks.jsonl'),
  outDir,
  platform,
  requireTelemetry = false,
  maxTotalBytes = DEFAULT_MAX_TOTAL_BYTES,
  maxCandidates = DEFAULT_MAX_CANDIDATES,
  maxBytes = MAX_BYTES,
  policyManifest = loadPolicyManifest(),
}) {
  if (!recordDir || !outDir) {
    throw new Error('Stage filter requires --record-dir and --out-dir');
  }
  validatePlatform(platform);
  if (!Number.isSafeInteger(maxTotalBytes) || maxTotalBytes <= 0) {
    throw new Error('Invalid maxTotalBytes');
  }
  if (!Number.isSafeInteger(maxCandidates) || maxCandidates <= 0) {
    throw new Error('Invalid maxCandidates');
  }

  const telemetry = await loadValidatedTelemetry(telemetryFile);
  if (requireTelemetry && telemetry.totalTasks === 0) {
    throw new Error('Telemetry file contains zero task records for a non-empty recording run');
  }
  await mkdir(outDir, { recursive: true, mode: 0o700 });

  const entries = (await readdir(recordDir)).filter(file => file.endsWith('.tar.gz')).sort(compareAscii);

  let approved = 0;
  let skipped = 0;
  let rejected = 0;
  let budgetSkipped = 0;
  let totalApprovedBytes = 0;
  const approvedTelemetryLines = [];
  const rejectedDetails = [];
  const budgetSkippedDetails = [];

  for (const file of entries) {
    const hash = file.slice(0, -7);
    if (!HASH.test(hash)) {
      rejected++;
      rejectedDetails.push({ hash, taskId: null, reason: 'Invalid task hash filename' });
      continue;
    }

    const taskEntry = telemetry.successfulByHash.get(hash);
    if (!taskEntry) {
      skipped++;
      continue;
    }

    const policy = getTaskPolicy(taskEntry.taskId, policyManifest);
    if (!policy) {
      rejected++;
      rejectedDetails.push({ hash, taskId: taskEntry.taskId, reason: 'Unsupported or unregistered task' });
      continue;
    }

    let validated;
    try {
      const rawBytes = await readBounded(join(recordDir, file), maxBytes);
      validated = validateAndNormalizeArchive(rawBytes, { policy, maxBytes });
    } catch (error) {
      rejected++;
      rejectedDetails.push({ hash, taskId: taskEntry.taskId, reason: error.message });
      continue;
    }

    if (approved >= maxCandidates || totalApprovedBytes + validated.byteLength > maxTotalBytes) {
      budgetSkipped++;
      budgetSkippedDetails.push({
        hash,
        taskId: taskEntry.taskId,
        byteLength: validated.byteLength,
        reason: approved >= maxCandidates ? 'maxCandidates exceeded' : 'maxTotalBytes exceeded',
      });
      continue;
    }

    await writeFile(join(outDir, `${hash}.tar.gz`), validated.normalizedBuffer, { mode: 0o600 });
    approvedTelemetryLines.push(JSON.stringify(taskEntry.record));
    approved++;
    totalApprovedBytes += validated.byteLength;
  }

  const filteredTelemetryContent = approvedTelemetryLines.length ? approvedTelemetryLines.join('\n') + '\n' : '';
  await writeFile(join(outDir, 'tasks.jsonl'), filteredTelemetryContent, { mode: 0o600 });

  const summary = {
    platform,
    policyVersion: POLICY_VERSION,
    approved,
    skipped,
    rejected,
    budgetSkipped,
    totalApprovedBytes,
    maxTotalBytes,
    maxCandidates,
    telemetryTasks: telemetry.totalTasks,
    cacheHitTasks: telemetry.cacheHitTasks,
    failedTasks: telemetry.failedTasks,
    rejectedDetails,
    budgetSkippedDetails,
  };
  await writeFile(join(outDir, 'stage-summary.json'), JSON.stringify(summary, null, 2) + '\n', { mode: 0o600 });
  return summary;
}

async function publishCandidates({
  recordDir,
  stagingDir,
  telemetryFile,
  platform,
  privateKey,
  putObject,
  maxConcurrency = DEFAULT_MAX_CONCURRENCY,
  maxTotalBytes = DEFAULT_MAX_TOTAL_BYTES,
  maxCandidates = DEFAULT_MAX_CANDIDATES,
  maxBytes = MAX_BYTES,
  policyManifest = loadPolicyManifest(),
}) {
  const effectiveDir = recordDir ?? stagingDir;
  if (!effectiveDir) {
    throw new Error('Publish requires --record-dir');
  }
  const effectiveTelemetry = telemetryFile ?? join(effectiveDir, 'tasks.jsonl');
  validatePlatform(platform);
  if (!Number.isSafeInteger(maxConcurrency) || maxConcurrency <= 0) {
    throw new Error('Invalid maxConcurrency');
  }
  if (!Number.isSafeInteger(maxTotalBytes) || maxTotalBytes <= 0) {
    throw new Error('Invalid maxTotalBytes');
  }
  if (!Number.isSafeInteger(maxCandidates) || maxCandidates <= 0) {
    throw new Error('Invalid maxCandidates');
  }
  const parsedKey = parsePrivateKey(privateKey);

  // Independently verify telemetry and every candidate archive before uploading anything.
  const telemetry = await loadValidatedTelemetry(effectiveTelemetry);
  const files = (await readdir(effectiveDir)).filter(file => file.endsWith('.tar.gz')).sort(compareAscii);

  const prepared = [];
  let skipped = 0;
  let totalBytes = 0;

  for (const file of files) {
    const hash = file.slice(0, -7);
    const keys = cacheKeys(hash);
    const taskEntry = telemetry.successfulByHash.get(hash);
    if (!taskEntry) {
      skipped++;
      continue;
    }

    const policy = getTaskPolicy(taskEntry.taskId, policyManifest);
    if (!policy) {
      skipped++;
      continue;
    }

    const rawBytes = await readBounded(join(effectiveDir, file), maxBytes);
    const { normalizedBuffer } = validateAndNormalizeArchive(rawBytes, { policy, maxBytes });

    if (prepared.length + 1 > maxCandidates) {
      throw new Error(`Candidate count exceeds publish limit (${maxCandidates})`);
    }
    if (totalBytes + normalizedBuffer.length > maxTotalBytes) {
      throw new Error(`Aggregate payload exceeds publish limit (${maxTotalBytes} bytes)`);
    }

    const manifest = signManifest(normalizedBuffer, {
      hash,
      taskId: taskEntry.taskId,
      platform,
      privateKey: parsedKey,
      policyVersion: POLICY_VERSION,
      policyManifest,
    });

    prepared.push({
      hash,
      taskId: taskEntry.taskId,
      keys,
      archive: normalizedBuffer,
      manifestBuffer: Buffer.from(JSON.stringify(manifest)),
    });
    totalBytes += normalizedBuffer.length;
  }

  // Readers discover entries via manifests. Upload blob first, manifest last.
  await runWithConcurrency(prepared, maxConcurrency, async item => {
    await createOnly(putObject, item.keys.archive, item.archive);
    await createOnly(putObject, item.keys.manifest, item.manifestBuffer);
  });

  return {
    published: prepared.length,
    skipped,
    totalBytes,
    platform,
    policyVersion: POLICY_VERSION,
  };
}

// The write gateway verifies either GitHub OIDC (issuer, audience, repository,
// workflow, master ref, protected environment) or an explicit write token, and enforces create-only PUTs.
async function publisher(baseUrl, { platform = '', writeToken } = {}) {
  if (typeof baseUrl !== 'string' || !baseUrl) {
    throw new Error('Missing --write-url');
  }
  const url = new URL(baseUrl);
  if (url.protocol !== 'https:' || url.search || url.hash || url.username || url.password) {
    throw new Error('Expected an HTTPS object gateway');
  }

  let bearerTokenPromise = writeToken ? Promise.resolve(writeToken) : null;
  function getBearerToken() {
    if (!bearerTokenPromise) {
      bearerTokenPromise = (async () => {
        if (!process.env.ACTIONS_ID_TOKEN_REQUEST_URL || !process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN) {
          throw new Error('Missing GitHub OIDC token request environment');
        }
        const tokenUrl = new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);
        tokenUrl.searchParams.set('audience', url.origin);
        const tokenResponse = await fetch(tokenUrl, {
          headers: { Authorization: `Bearer ${process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}` },
          redirect: 'error',
          signal: AbortSignal.timeout(10000),
        });
        const { value } = JSON.parse(await readResponse(tokenResponse, 32768));
        if (!value) {
          throw new Error('Missing OIDC token');
        }
        return value;
      })();
    }
    return bearerTokenPromise;
  }

  const base = url.href.replace(/\/+$/, '');
  const suffix = platform ? `/${platform}` : '';
  const normalizedBase = suffix && !base.endsWith(suffix) ? `${base}${suffix}` : base;
  return async (key, body, headers) => {
    const bearerToken = await getBearerToken();
    const objectUrl = `${normalizedBase}/${key}`;
    const options = { redirect: 'error', signal: AbortSignal.timeout(30000) };
    const auth = { Authorization: `Bearer ${bearerToken}` };
    const response = await fetch(objectUrl, {
      ...options,
      method: 'PUT',
      headers: { ...auth, ...headers },
      body,
    });
    await response.body?.cancel();
    const { status } = response;
    if (status === 409 || status === 412) {
      const current = await fetch(objectUrl, { ...options, headers: auth });
      return { status, existingDigest: sha256(await readResponse(current, MAX_BYTES)) };
    }
    return { status };
  };
}

function parseCliArgs(argv, env = process.env) {
  const opts = {
    stageFilter: false,
    requireTelemetry: false,
    recordDir: '',
    telemetryFile: '',
    outDir: '',
    platform: env.FLUENT_NX_CACHE_PLATFORM || '',
    writeUrl: env.FLUENT_NX_CACHE_WRITE_URL || '',
    signingKeyEnv: 'FLUENT_NX_CACHE_PRIVATE_KEY',
    writeTokenEnv: '',
    maxTotalBytes: DEFAULT_MAX_TOTAL_BYTES,
    maxCandidates: DEFAULT_MAX_CANDIDATES,
    maxConcurrency: DEFAULT_MAX_CONCURRENCY,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--stage-filter') {
      opts.stageFilter = true;
      continue;
    }
    if (arg === '--require-telemetry') {
      opts.requireTelemetry = true;
      continue;
    }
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
      case '--record-dir':
        opts.recordDir = value;
        break;
      case '--telemetry-file':
        opts.telemetryFile = value;
        break;
      case '--out-dir':
        opts.outDir = value;
        break;
      case '--platform':
        opts.platform = value;
        break;
      case '--write-url':
        opts.writeUrl = value;
        break;
      case '--signing-key-env':
        opts.signingKeyEnv = value;
        break;
      case '--write-token-env':
        opts.writeTokenEnv = value;
        break;
      case '--max-total-bytes':
        opts.maxTotalBytes = parsePositiveInt(value, '--max-total-bytes');
        break;
      case '--max-candidates':
        opts.maxCandidates = parsePositiveInt(value, '--max-candidates');
        break;
      case '--max-concurrency':
        opts.maxConcurrency = parsePositiveInt(value, '--max-concurrency');
        break;
      default:
        throw new Error(`Unknown CLI flag: ${flag}`);
    }
  }

  return opts;
}

async function main(argv = process.argv.slice(2)) {
  const opts = parseCliArgs(argv, process.env);

  if (opts.stageFilter) {
    const summary = await stageFilterCandidates({
      recordDir: opts.recordDir,
      telemetryFile: opts.telemetryFile || join(opts.recordDir, 'tasks.jsonl'),
      outDir: opts.outDir,
      platform: opts.platform,
      requireTelemetry: opts.requireTelemetry,
      maxTotalBytes: opts.maxTotalBytes,
      maxCandidates: opts.maxCandidates,
    });
    console.log(JSON.stringify(summary));
    return;
  }

  const privateKey = process.env[opts.signingKeyEnv];
  if (!privateKey) {
    throw new Error(`Missing signing key in environment variable ${opts.signingKeyEnv}`);
  }

  let writeToken;
  if (opts.writeTokenEnv) {
    writeToken = process.env[opts.writeTokenEnv];
    if (!writeToken) {
      throw new Error(`Missing write token in environment variable ${opts.writeTokenEnv}`);
    }
  }

  validatePlatform(opts.platform);
  const putObject = await publisher(opts.writeUrl, { platform: opts.platform, writeToken });
  const result = await publishCandidates({
    recordDir: opts.recordDir,
    telemetryFile: opts.telemetryFile || join(opts.recordDir, 'tasks.jsonl'),
    platform: opts.platform,
    privateKey,
    putObject,
    maxConcurrency: opts.maxConcurrency,
    maxTotalBytes: opts.maxTotalBytes,
    maxCandidates: opts.maxCandidates,
  });
  console.log(JSON.stringify(result));
}

if (require.main === module) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = {
  DEFAULT_MAX_TOTAL_BYTES,
  DEFAULT_MAX_CANDIDATES,
  DEFAULT_MAX_CONCURRENCY,
  loadValidatedTelemetry,
  parseCliArgs,
  publishCandidates,
  stageFilterCandidates,
};
