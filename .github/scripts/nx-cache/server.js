const { createServer } = require('node:http');
const { randomUUID } = require('node:crypto');
const { createWriteStream } = require('node:fs');
const { link, mkdir, rm, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { pipeline } = require('node:stream/promises');
const {
  HASH,
  MAX_BYTES,
  TASK_OUTPUTS,
  cacheKeys,
  readBounded,
  readResponse,
  sha256,
  validateArchive,
  verifyManifest,
} = require('./validate');

const MANIFEST_LIMIT = 4096;

async function startCacheServer({
  mode = 'read-only',
  stagingDir,
  remoteBaseUrl,
  publicKey,
  maxBytes = MAX_BYTES,
  timeoutMs = 3000,
  failureThreshold = 3,
  cooldownMs = 30000,
  onEvent,
} = {}) {
  if (!['read-only', 'record'].includes(mode) || (mode === 'record' && !stagingDir)) {
    throw new Error('Invalid cache mode or missing record directory');
  }
  if (mode === 'record') {
    await mkdir(stagingDir, { recursive: true, mode: 0o700 });
  }
  const recorded = new Map();
  const stats = { hits: 0, misses: 0, bytesRestored: 0, staged: 0, rejected: 0, failures: 0, circuitSkips: 0 };
  let failures = 0;
  let nextAttempt = 0;
  const getStats = () => ({ ...stats, circuitOpen: nextAttempt > Date.now() });

  async function record(request, hash) {
    const temp = join(stagingDir, `${hash}.${randomUUID()}.part`);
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
      // The task ID is only known after postTasksExecution. Narrow the output
      // set to that task again when publishing, before signing anything.
      const archive = validateArchive(await readBounded(temp, maxBytes), {
        maxBytes,
        outputs: [...TASK_OUTPUTS.values()].flat(),
      });
      await writeFile(temp, archive);
      await link(temp, join(stagingDir, `${hash}.tar.gz`));
      recorded.set(hash, sha256(archive));
      stats.staged++;
      return 200;
    } catch (error) {
      return error.code === 'EEXIST' ? 409 : 403;
    } finally {
      await rm(temp, { force: true });
    }
  }

  async function verifiedHit(hash, get) {
    const manifest = JSON.parse(await get('manifest', MANIFEST_LIMIT));
    const archive = await get('archive', maxBytes);
    verifyManifest(manifest, archive, { hash, publicKey });
    return validateArchive(archive, { maxBytes, outputs: TASK_OUTPUTS.get(manifest.taskId) });
  }

  async function retrieve(hash) {
    if (stagingDir) {
      try {
        const archivePath = join(stagingDir, `${hash}.tar.gz`);
        if (recorded.has(hash)) {
          const archive = await readBounded(archivePath, maxBytes);
          if (sha256(archive) !== recorded.get(hash)) {
            throw new Error('Staged cache entry changed');
          }
          return archive;
        }
        return await verifiedHit(hash, (kind, limit) =>
          readBounded(kind === 'archive' ? archivePath : join(stagingDir, `${hash}.json`), limit),
        );
      } catch (error) {
        if (error.code !== 'ENOENT') {
          throw error;
        }
      }
    }
    if (!remoteBaseUrl) {
      return;
    }
    if (nextAttempt > Date.now()) {
      stats.circuitSkips++;
      return;
    }
    const keys = cacheKeys(hash);
    const signal = AbortSignal.timeout(timeoutMs);
    try {
      const archive = await verifiedHit(hash, async (kind, limit) => {
        const response = await fetch(`${remoteBaseUrl.replace(/\/$/, '')}/${keys[kind]}`, {
          signal,
          redirect: 'error',
        });
        if (response.status === 404) {
          await response.body?.cancel();
          throw Object.assign(new Error('Cache miss'), { code: 'ENOENT' });
        }
        return readResponse(response, limit);
      });
      failures = 0;
      return archive;
    } catch (error) {
      if (error.code === 'ENOENT') {
        return;
      }
      if (++failures >= failureThreshold) {
        nextAttempt = Date.now() + cooldownMs;
        failures = 0;
      }
      throw error;
    }
  }

  const server = createServer(async (request, response) => {
    const hash = request.url.match(/^\/v1\/cache\/([^/]+)$/)?.[1];
    const put = request.method === 'PUT';
    let status = put ? 403 : 404;
    let archive;
    let reason;
    try {
      if (hash && HASH.test(hash)) {
        if (put && mode === 'record') {
          status = await record(request, hash);
        } else if (request.method === 'GET') {
          archive = await retrieve(hash);
          if (archive) {
            status = 200;
            stats.hits++;
            stats.bytesRestored += archive.length;
          }
        }
      }
    } catch (error) {
      stats.failures++;
      reason = error.name;
    }
    if (put && status !== 200) {
      stats.rejected++;
    } else if (request.method === 'GET' && status === 404) {
      stats.misses++;
    }
    request.resume();
    response.writeHead(status, { 'Content-Type': 'application/octet-stream', 'Content-Length': archive?.length ?? 0 });
    response.end(archive);
    onEvent?.({ method: request.method, hash: HASH.test(hash) ? hash : undefined, status, reason });
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  const close = () => new Promise(resolve => server.close(resolve));
  return { server, port, url: `http://127.0.0.1:${port}`, close, getStats };
}

async function main() {
  const { FLUENT_NX_CACHE_DIR: dir, FLUENT_NX_CACHE_MODE: mode, FLUENT_NX_CACHE_URL: remoteBaseUrl } = process.env;
  const cache = await startCacheServer({
    mode,
    stagingDir: dir,
    remoteBaseUrl,
    publicKey: process.env.FLUENT_NX_CACHE_PUBLIC_KEY,
    onEvent: event => console.log(JSON.stringify(event)),
  });
  async function shutdown() {
    await cache.close();
    await writeFile(join(dir, 'stats.json'), JSON.stringify(cache.getStats()));
  }
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
  await writeFile(join(dir, 'ready.json'), JSON.stringify({ url: cache.url, pid: process.pid }), { flag: 'wx' });
}

if (require.main === module) {
  main().catch(error => {
    console.error(error.message);
    process.exit(1);
  });
}

module.exports = { startCacheServer };
