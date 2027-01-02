'use strict';

const { createServer } = require('node:http');
const { randomUUID } = require('node:crypto');
const { createWriteStream } = require('node:fs');
const { link, mkdir, rename, rm, writeFile } = require('node:fs/promises');
const { dirname, join } = require('node:path');
const { pipeline } = require('node:stream/promises');
const {
  HASH,
  MAX_BYTES,
  POLICY_VERSION,
  cacheKeys,
  getAllowedCandidateOutputs,
  loadPolicyManifest,
  parsePublicKey,
  readBounded,
  readResponse,
  validateAndNormalizeArchive,
  validatePlatform,
  verifyManifest,
} = require('./validate');

const MANIFEST_LIMIT = 4096;
const DEFAULT_MAX_CONCURRENCY = 8;

class CacheRejectionError extends Error {
  constructor(message) {
    super(message);
    this.name = 'CacheRejectionError';
  }
}

class CacheMissError extends Error {
  constructor(message) {
    super(message);
    this.name = 'CacheMissError';
    this.code = 'ENOENT';
  }
}

function createSemaphore(limit) {
  let active = 0;
  const queue = [];
  return {
    async run(fn) {
      if (active >= limit) {
        await new Promise(resolve => queue.push(resolve));
      }
      active++;
      try {
        return await fn();
      } finally {
        active--;
        const next = queue.shift();
        if (next) {
          next();
        }
      }
    },
  };
}

async function writeFileAtomic(filePath, content, mode = 0o600) {
  await mkdir(dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await writeFile(tempPath, content, { mode });
    await rename(tempPath, filePath);
  } catch (error) {
    await rm(tempPath, { force: true });
    throw error;
  }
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

function parseCliArgs(argv, env = process.env) {
  const opts = {
    mode: env.FLUENT_NX_CACHE_MODE || 'read-only',
    portFile: env.FLUENT_NX_CACHE_PORT_FILE || '',
    statsFile: env.FLUENT_NX_CACHE_STATS_FILE || '',
    platform: env.FLUENT_NX_CACHE_PLATFORM || '',
    readUrl: env.FLUENT_NX_CACHE_URL || '',
    publicKey: env.FLUENT_NX_CACHE_PUBLIC_KEY || '',
    recordDir: env.FLUENT_NX_CACHE_DIR || '',
    maxConcurrency: DEFAULT_MAX_CONCURRENCY,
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
      case '--mode':
        opts.mode = value;
        break;
      case '--port-file':
        opts.portFile = value;
        break;
      case '--stats-file':
        opts.statsFile = value;
        break;
      case '--platform':
        opts.platform = value;
        break;
      case '--read-url':
        opts.readUrl = value;
        break;
      case '--public-key':
        opts.publicKey = value;
        break;
      case '--public-key-env':
        opts.publicKey = env[value] || '';
        break;
      case '--record-dir':
        opts.recordDir = value;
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

async function startCacheServer({
  mode = 'read-only',
  platform,
  readUrl,
  remoteBaseUrl,
  publicKey,
  recordDir,
  stagingDir,
  statsFile = '',
  maxConcurrency = DEFAULT_MAX_CONCURRENCY,
  maxBytes = MAX_BYTES,
  timeoutMs = 3000,
  failureThreshold = 3,
  cooldownMs = 30000,
  policyManifest = loadPolicyManifest(),
  onEvent,
} = {}) {
  const effectiveReadUrl = readUrl ?? remoteBaseUrl ?? '';
  const effectiveRecordDir = recordDir ?? stagingDir ?? '';

  if (mode !== 'read-only' && mode !== 'record') {
    throw new Error(`Invalid cache mode: ${mode}`);
  }
  validatePlatform(platform);
  if (!Number.isSafeInteger(maxConcurrency) || maxConcurrency <= 0) {
    throw new Error(`Invalid maxConcurrency: ${maxConcurrency}`);
  }
  if (mode === 'record' && !effectiveRecordDir) {
    throw new Error('Missing record directory for record mode');
  }

  let parsedPublicKey = null;
  let normalizedReadUrl = '';
  if (effectiveReadUrl) {
    const parsedUrl = new URL(effectiveReadUrl);
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      throw new Error(`Unsupported read URL protocol: ${parsedUrl.protocol}`);
    }
    normalizedReadUrl = effectiveReadUrl.replace(/\/+$/, '');
    parsedPublicKey = parsePublicKey(publicKey);
  } else if (publicKey) {
    parsedPublicKey = parsePublicKey(publicKey);
  }

  if (mode === 'record') {
    await mkdir(effectiveRecordDir, { recursive: true, mode: 0o700 });
  }

  const allowedCandidateRoots = getAllowedCandidateOutputs(policyManifest);
  const semaphore = createSemaphore(maxConcurrency);
  const stats = {
    remoteHits: 0,
    misses: 0,
    rejected: 0,
    failures: 0,
    circuitSkips: 0,
    restoredBytes: 0,
    remoteRetrieveMs: 0,
    recordedCandidates: 0,
    recordedRejected: 0,
    readOnlyPutRejected: 0,
  };

  let consecutiveFailures = 0;
  let nextAttempt = 0;
  const getStats = () => ({ ...stats, circuitOpen: nextAttempt > Date.now() });

  async function record(request, hash) {
    const temp = join(effectiveRecordDir, `${hash}.${randomUUID()}.part`);
    try {
      let received = 0;
      await pipeline(
        request,
        async function* (source) {
          for await (const chunk of source) {
            received += chunk.length;
            if (received <= maxBytes) {
              yield chunk;
            }
          }
        },
        createWriteStream(temp, { flags: 'wx', mode: 0o600 }),
      );
      if (received > maxBytes) {
        return 403;
      }
      // The task ID is only known after postTasksExecution. Record stage accepts
      // structurally valid unclassified candidates and NEVER replays them on GET.
      const rawBuffer = await readBounded(temp, maxBytes);
      const {
        normalizedBuffer,
        sha256: digest,
        byteLength,
        archiveKind,
      } = validateAndNormalizeArchive(rawBuffer, {
        kind: 'unclassified-candidate',
        allowedRoots: allowedCandidateRoots,
        maxBytes,
      });
      await writeFile(temp, normalizedBuffer, { mode: 0o600 });
      await link(temp, join(effectiveRecordDir, `${hash}.tar.gz`));

      const meta = {
        hash,
        platform,
        policyVersion: POLICY_VERSION,
        archiveKind,
        sha256: digest,
        byteLength,
        recordedAt: new Date().toISOString(),
      };
      await writeFileAtomic(join(effectiveRecordDir, `${hash}.meta.json`), JSON.stringify(meta, null, 2) + '\n');
      stats.recordedCandidates++;
      return 200;
    } catch (error) {
      return error.code === 'EEXIST' ? 409 : 403;
    } finally {
      await rm(temp, { force: true });
    }
  }

  async function fetchObject(key, limit, signal) {
    const response = await fetch(`${normalizedReadUrl}/${key}`, {
      signal,
      redirect: 'error',
    });
    if (response.status === 404) {
      await response.body?.cancel();
      throw new CacheMissError('Cache miss');
    }
    return readResponse(response, limit);
  }

  // Never replay local recordDir entries on GET (eliminates the unclassified staging trap).
  // Both read-only and record modes perform verified read-through when readUrl + publicKey are configured.
  async function retrieveRemote(hash) {
    if (!normalizedReadUrl || !parsedPublicKey) {
      return null;
    }
    if (nextAttempt > Date.now()) {
      stats.circuitSkips++;
      return null;
    }

    return semaphore.run(async () => {
      if (nextAttempt > Date.now()) {
        stats.circuitSkips++;
        return null;
      }

      const startedAt = Date.now();
      const keys = cacheKeys(hash, POLICY_VERSION);
      const signal = AbortSignal.timeout(timeoutMs);
      let manifestBytes;
      let archiveBytes;

      try {
        try {
          manifestBytes = await fetchObject(keys.manifest, MANIFEST_LIMIT, signal);
          archiveBytes = await fetchObject(keys.archive, maxBytes, signal);
        } catch (error) {
          if (error instanceof CacheMissError || error.code === 'ENOENT') {
            consecutiveFailures = 0;
            return null;
          }
          if (++consecutiveFailures >= failureThreshold) {
            nextAttempt = Date.now() + cooldownMs;
            consecutiveFailures = 0;
          }
          throw error;
        }

        // Remote origin responded cleanly; reset transport failure streak even if artifact fails validation.
        consecutiveFailures = 0;

        try {
          const manifest = JSON.parse(manifestBytes.toString('utf8'));
          const { policy } = verifyManifest(manifest, archiveBytes, {
            hash,
            platform,
            publicKey: parsedPublicKey,
            policyVersion: POLICY_VERSION,
            policyManifest,
          });
          const { normalizedBuffer } = validateAndNormalizeArchive(archiveBytes, { policy, maxBytes });
          return normalizedBuffer;
        } catch (error) {
          throw new CacheRejectionError(error.message);
        }
      } finally {
        stats.remoteRetrieveMs += Date.now() - startedAt;
      }
    });
  }

  const server = createServer(async (request, response) => {
    const urlPath = (request.url || '').split('?')[0];

    if (request.method === 'GET' && urlPath === '/health') {
      const payload = Buffer.from(JSON.stringify({ ok: true, mode, platform }));
      response.writeHead(200, {
        'Content-Type': 'application/json',
        'Content-Length': payload.length,
      });
      response.end(payload);
      return;
    }

    const hashMatch = urlPath.match(/^\/v1\/cache\/([^/]+)$/);
    const hash = hashMatch?.[1];
    const isPut = request.method === 'PUT';
    const isGet = request.method === 'GET';

    if (!isGet && !isPut) {
      request.resume();
      response.writeHead(405, { 'Content-Length': 0 });
      response.end();
      return;
    }

    let status = isPut ? 403 : 404;
    let archive;
    let reason;

    try {
      if (hash && HASH.test(hash)) {
        if (isPut) {
          if (mode === 'record') {
            status = await record(request, hash);
            if (status !== 200) {
              stats.recordedRejected++;
              reason = status === 409 ? 'DuplicateCandidate' : 'InvalidCandidate';
            }
          } else {
            stats.readOnlyPutRejected++;
            reason = 'ReadOnlyMode';
          }
        } else if (isGet) {
          archive = await retrieveRemote(hash);
          if (archive) {
            status = 200;
            stats.remoteHits++;
            stats.restoredBytes += archive.length;
          }
        }
      } else if (isPut) {
        if (mode === 'record') {
          stats.recordedRejected++;
        } else {
          stats.readOnlyPutRejected++;
        }
        reason = 'InvalidHash';
      }
    } catch (error) {
      if (error instanceof CacheRejectionError) {
        stats.rejected++;
        reason = error.name;
      } else {
        stats.failures++;
        reason = error.name || 'Error';
      }
    }

    if (isGet && status === 404) {
      stats.misses++;
    }

    request.resume();
    response.writeHead(status, {
      'Content-Type': 'application/octet-stream',
      'Content-Length': archive?.length ?? 0,
    });
    response.end(archive);
    onEvent?.({
      method: request.method,
      hash: hash && HASH.test(hash) ? hash : undefined,
      status,
      reason,
    });
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  let closed = false;
  const close = async () => {
    if (closed) {
      return;
    }
    closed = true;
    await new Promise(resolve => server.close(() => resolve()));
    if (statsFile) {
      await writeFileAtomic(statsFile, JSON.stringify(getStats(), null, 2) + '\n');
    }
  };
  return { server, port, url: `http://127.0.0.1:${port}`, close, getStats };
}

async function main(argv = process.argv.slice(2)) {
  const opts = parseCliArgs(argv, process.env);
  const statsPath = opts.statsFile || (opts.recordDir ? join(opts.recordDir, 'stats.json') : '');
  const cache = await startCacheServer({
    mode: opts.mode,
    platform: opts.platform,
    readUrl: opts.readUrl || undefined,
    publicKey: opts.publicKey || undefined,
    recordDir: opts.recordDir || undefined,
    statsFile: statsPath || undefined,
    maxConcurrency: opts.maxConcurrency,
    onEvent: event => console.log(JSON.stringify(event)),
  });

  let shuttingDown = false;

  async function shutdown() {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    await cache.close();
  }

  process.once('SIGTERM', () => {
    shutdown()
      .then(() => process.exit(0))
      .catch(error => {
        console.error(error.message);
        process.exit(1);
      });
  });
  process.once('SIGINT', () => {
    shutdown()
      .then(() => process.exit(0))
      .catch(error => {
        console.error(error.message);
        process.exit(1);
      });
  });

  if (opts.portFile) {
    await writeFileAtomic(opts.portFile, `${cache.port}\n`, 0o644);
  } else if (opts.recordDir) {
    await writeFile(join(opts.recordDir, 'ready.json'), JSON.stringify({ url: cache.url, pid: process.pid }), {
      flag: 'wx',
    });
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error(error.message);
    process.exit(1);
  });
}

module.exports = { startCacheServer, parseCliArgs, DEFAULT_MAX_CONCURRENCY };
