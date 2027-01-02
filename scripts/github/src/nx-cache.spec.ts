import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { Server, createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';

const scripts = resolve(__dirname, '../../../.github/scripts/nx-cache');
const { createManifest, validateArchive, verifyManifest, sha256 } = require(join(scripts, 'validate.js'));
const { startCacheServer } = require(join(scripts, 'server.js'));
const { publishCandidates } = require(join(scripts, 'publish.js'));
const { markdown, summarize } = require(join(scripts, 'metrics.js'));

const hash = '12345678901234567890';
const taskId = 'react-button:build-js';
const task = { hash, taskId, project: 'react-button', target: 'build-js', status: 'success' };
const path = 'packages/react-components/react-button/library/lib/index.js';
const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const endpoint = `/v1/cache/${hash}`;

interface Entry {
  name: string;
  data?: Buffer;
  type?: string;
}

// Independent tar fixture supporting invalid paths and special-file flags
// which ordinary tar writers won't let a test construct.
function tar(entries: Entry[], code = 0): Buffer {
  const exit = Buffer.alloc(4);
  exit.writeUInt32BE(code);
  const blocks: Buffer[] = [];
  const files: Entry[] = [
    ...entries,
    { name: 'terminalOutput', data: Buffer.from('private log') },
    { name: 'code', data: exit, type: '\0' },
  ];
  for (const { name, data = Buffer.from('output'), type = '0' } of files) {
    const header = Buffer.alloc(512);
    header.write(name);
    header.write('0007777', 100);
    header.write(data.length.toString(8).padStart(11, '0'), 124);
    header.fill(32, 148, 156);
    header.write(type, 156);
    const sum = header.reduce((total, byte) => total + byte, 0);
    header.write(sum.toString(8).padStart(6, '0') + '\0 ', 148);
    blocks.push(header, data, Buffer.alloc((512 - (data.length % 512)) % 512));
  }
  return gzipSync(Buffer.concat([...blocks, Buffer.alloc(1024)]));
}

const raw = tar([{ name: path }]);
const archive = validateArchive(raw, { outputs: ['packages/react-components/react-button/library/lib'] });
const manifest = createManifest(archive, { taskId, hash, privateKey });

describe('Nx HTTP archive', () => {
  it('preserves output bytes, strips terminal text and normalizes modes', () => {
    const bytes = gunzipSync(validateArchive(tar([{ name: 'dist/index.d.ts' }])));
    expect(bytes.includes('output')).toBe(true);
    expect(bytes.includes('private log')).toBe(false);
    expect(bytes.includes('0007777')).toBe(false);
    expect(bytes.includes('0000644')).toBe(true);
    expect(() =>
      validateArchive(tar([{ name: 'packages/react-components/react-utilities/lib/hooks/useEventCallback.js' }]), {
        outputs: ['packages/react-components/react-utilities/lib'],
      }),
    ).not.toThrow();
  });

  it.each(['1', '2', '3', '4', '6', 'x'])('rejects unsupported tar type %s', type => {
    expect(() => validateArchive(tar([{ name: 'lib/item', type }]))).toThrow(/type/);
  });

  it.each([
    '/dist/file',
    '../dist/file',
    'lib/../../file',
    'lib/..\\file',
    'dist/.github/workflows/test.yml',
    'dist/node_modules/file',
    'lib/.git/hooks/run',
    'lib/.yarn/config',
    'dist/package.json',
    'dist/.env',
    'dist/private.key',
    'dist-other/file',
    'src/index.ts',
  ])('rejects %s', name => {
    expect(() => validateArchive(tar([{ name }]))).toThrow();
  });

  it('rejects empty results, duplicate files, bad checksums and nonzero exits', () => {
    const entry = { name: 'dist/file' };
    expect(() => validateArchive(tar([]))).toThrow(/Missing task outputs/);
    expect(() => validateArchive(tar([entry, entry]))).toThrow(/Duplicate/);
    expect(() => validateArchive(tar([entry, { name: 'dist/file/other' }]))).toThrow(/directory/);
    expect(() => validateArchive(tar([entry], 1))).toThrow(/exit code/);
    const bytes = gunzipSync(tar([entry]));
    bytes[0]++;
    expect(() => validateArchive(gzipSync(bytes))).toThrow(/checksum/);
  });

  it('bounds both compressed and inflated bytes', () => {
    const large = tar([{ name: 'lib/file', data: Buffer.alloc(16384) }]);
    expect(() => validateArchive(large, { maxBytes: 10 })).toThrow(/limit/);
    expect(() => validateArchive(large, { maxBytes: 4096 })).toThrow();
  });

  it('binds the task ID, requested hash and archive digest to an Ed25519 signature', () => {
    expect(() => verifyManifest(manifest, archive, { hash, publicKey })).not.toThrow();
    expect(() => verifyManifest({ ...manifest, taskId: 'react-button:build' }, archive, { hash, publicKey })).toThrow();
    expect(() => verifyManifest(manifest, archive, { hash: hash + '0', publicKey })).toThrow();
    expect(() => verifyManifest(manifest, raw, { hash, publicKey })).toThrow(/digest/);
  });
});

describe('Nx cache adapter and publisher', () => {
  let stagingDir: string;
  let upstream: Server;
  let remoteBaseUrl: string;
  let requests: string[];
  let objects: Map<string, Buffer>;
  let cache: Awaited<ReturnType<typeof startCacheServer>>;

  beforeEach(async () => {
    stagingDir = resolve(__dirname, `nx-cache-${randomUUID()}`);
    mkdirSync(stagingDir);
    requests = [];
    objects = new Map([
      [`${endpoint}.json`, Buffer.from(JSON.stringify(manifest))],
      [`${endpoint}.tar.gz`, archive],
    ]);
    upstream = createServer((request, response) => {
      requests.push(`${request.method} ${request.url}`);
      const body = objects.get(request.url!);
      response.writeHead(body ? 200 : 503);
      response.end(body);
    });
    await new Promise<void>(done => {
      upstream.listen(0, '127.0.0.1', done);
    });
    const address = upstream.address();
    if (!address || typeof address === 'string') {
      throw new Error('Missing loopback address');
    }
    remoteBaseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    await cache?.close();
    cache = undefined;
    await new Promise<void>(done => {
      upstream.close(() => done());
    });
    rmSync(stagingDir, { recursive: true, force: true });
  });

  it('serves a verified hit and rejects writes without sending a PUT upstream', async () => {
    cache = await startCacheServer({ remoteBaseUrl, mode: 'read-only', publicKey });
    const url = cache.url + endpoint;
    expect((await fetch(url, { method: 'PUT', body: new Uint8Array(raw) })).status).toBe(403);
    expect(requests).toEqual([]);
    const hit = await fetch(url);
    expect(hit.status).toBe(200);
    expect(Buffer.from(await hit.arrayBuffer())).toEqual(archive);
    expect(cache.getStats()).toMatchObject({ bytesRestored: archive.length, hits: 1, rejected: 1 });
  });

  it('turns a bad signature, corrupt payload and signed but undeclared output into misses', async () => {
    cache = await startCacheServer({ remoteBaseUrl, publicKey });
    const url = cache.url + endpoint;
    objects.set(`${endpoint}.json`, Buffer.from(JSON.stringify({ ...manifest, signature: 'invalid' })));
    expect((await fetch(url)).status).toBe(404);
    objects.set(`${endpoint}.json`, Buffer.from(JSON.stringify(manifest)));
    objects.set(`${endpoint}.tar.gz`, Buffer.from('bad gzip'));
    expect((await fetch(url)).status).toBe(404);
    const unsafe = tar([{ name: 'dist/file' }]);
    objects.set(`${endpoint}.tar.gz`, unsafe);
    objects.set(`${endpoint}.json`, Buffer.from(JSON.stringify(createManifest(unsafe, { hash, privateKey, taskId }))));
    expect((await fetch(url)).status).toBe(404);
    expect(cache.getStats()).toMatchObject({ hits: 0, misses: 3 });
  });

  it('stops contacting an unavailable remote after the failure threshold', async () => {
    objects.clear();
    cache = await startCacheServer({ remoteBaseUrl, publicKey, failureThreshold: 2 });
    for (let i = 0; i < 3; i++) {
      expect((await fetch(cache.url + endpoint)).status).toBe(404);
    }
    expect(requests).toHaveLength(2);
    expect(cache.getStats()).toMatchObject({ circuitOpen: true, failures: 2, circuitSkips: 1 });
  });

  it('stages successful PUTs once, validates hashes and verifies same-run contents', async () => {
    cache = await startCacheServer({ stagingDir, mode: 'record' });
    const put = { method: 'PUT', body: new Uint8Array(raw) };
    expect((await fetch(`${cache.url}/v1/cache/invalid`, put)).status).toBe(403);
    const url = cache.url + endpoint;
    expect((await fetch(url, put)).status).toBe(200);
    expect((await fetch(url, put)).status).toBe(409);
    const file = join(stagingDir, `${hash}.tar.gz`);
    expect(readFileSync(file)).toEqual(archive);
    expect((await fetch(url)).status).toBe(200);
    writeFileSync(file, raw);
    expect((await fetch(url)).status).toBe(404);
  });

  it('requires a signed manifest for pre-staged files in read-only mode', async () => {
    cache = await startCacheServer({ stagingDir, publicKey });
    writeFileSync(join(stagingDir, `${hash}.tar.gz`), archive);
    expect((await fetch(cache.url + endpoint)).status).toBe(404);
    writeFileSync(join(stagingDir, `${hash}.json`), JSON.stringify(manifest));
    expect((await fetch(cache.url + endpoint)).status).toBe(200);
  });

  function stage(record = task) {
    writeFileSync(join(stagingDir, `${hash}.tar.gz`), raw);
    writeFileSync(join(stagingDir, 'tasks.jsonl'), JSON.stringify(record) + '\n');
  }

  it('publishes sanitized bytes and a signed manifest with create-only preconditions', async () => {
    stage();
    const putObject = jest.fn();
    const result = await publishCandidates({ stagingDir, putObject, privateKey });
    expect(result).toEqual({ published: 1, skipped: 0 });
    const headers = { 'If-None-Match': '*' };
    expect(putObject).toHaveBeenNthCalledWith(1, `v1/cache/${hash}.tar.gz`, archive, headers);
    const signed = Buffer.from(JSON.stringify(manifest));
    expect(putObject).toHaveBeenNthCalledWith(2, `v1/cache/${hash}.json`, signed, headers);
  });

  it('skips unrelated tasks and failed executions, and refuses mismatched outputs', async () => {
    const putObject = jest.fn();
    const publish = () => publishCandidates({ stagingDir, putObject, privateKey });
    stage({ ...task, target: 'test', taskId: 'react-button:test' });
    await expect(publish()).resolves.toMatchObject({ skipped: 1 });
    stage({ ...task, status: 'failure' });
    await expect(publish()).resolves.toMatchObject({ skipped: 1 });
    stage({ ...task, target: 'build', taskId: 'react-button:build' });
    await expect(publish()).rejects.toThrow(/Undeclared/);
    expect(putObject).not.toHaveBeenCalled();
  });

  it('accepts identical existing objects and never retries a write on a digest conflict', async () => {
    stage();
    const putObject = jest.fn((_key, body) => ({ status: 412, existingDigest: sha256(body) }));
    await expect(publishCandidates({ stagingDir, putObject, privateKey })).resolves.toMatchObject({ published: 1 });
    putObject.mockClear().mockReturnValue({ status: 409, existingDigest: sha256(raw) });
    await expect(publishCandidates({ stagingDir, putObject, privateKey })).rejects.toThrow(/Digest conflict/);
    expect(putObject).toHaveBeenCalledTimes(1);
  });
});

it('reports duplicate executions and wall seconds without double-counting parallel tasks', () => {
  const records = [
    { ...task, startTime: 0, endTime: 2000 },
    { ...task, startTime: 1000, endTime: 3000 },
    { ...task, status: 'remote-cache', startTime: 3000, endTime: 3500 },
  ];
  const metrics = summarize(records.map(record => JSON.stringify(record)).join('\n'), {
    hits: 1,
    misses: 2,
    bytesRestored: 512,
  });
  expect(metrics).toMatchObject({
    uniqueExecutedHashes: 1,
    duplicateExecutions: 1,
    hits: 1,
    misses: 2,
    bytesRestored: 512,
    restoredWallSeconds: 0.5,
    executedWallSeconds: 3,
  });
  expect(markdown(metrics)).toContain('512 bytes restored');
});
