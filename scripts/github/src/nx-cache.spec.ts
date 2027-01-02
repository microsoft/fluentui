import { execFileSync } from 'node:child_process';
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { Server, createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';

const workspaceRoot = resolve(__dirname, '../../..');
const scripts = resolve(workspaceRoot, '.github/scripts/nx-cache');
const {
  POLICY_VERSION,
  getAllowedCandidateOutputs,
  getTaskPolicy,
  loadPolicyManifest,
  sha256,
  signManifest,
  validateAndNormalizeArchive,
  verifyManifest,
} = require(join(scripts, 'validate.js'));
const { formatPolicyManifest, generatePolicyManifest } = require(join(scripts, 'generate-policy-manifest.js'));
const { startCacheServer } = require(join(scripts, 'server.js'));
const { publishCandidates, stageFilterCandidates } = require(join(scripts, 'publish.js'));
const { markdown, summarize } = require(join(scripts, 'metrics.js'));

const platform = 'Linux-X64';
const otherPlatform = 'macOS-ARM64';
const buildJsHash = '12345678901234567890';
const typeCheckHash = 'abcdef0123456789abcdef01';
const buildJsTaskId = 'react-button:build-js';
const typeCheckTaskId = 'react-button:type-check';
const buildJsTask = {
  hash: buildJsHash,
  taskId: buildJsTaskId,
  project: 'react-button',
  target: 'build-js',
  status: 'success',
};
const typeCheckTask = {
  hash: typeCheckHash,
  taskId: typeCheckTaskId,
  project: 'react-button',
  target: 'type-check',
  status: 'success',
};

const buttonLibPath = 'packages/react-components/react-button/library/lib/index.js';
const buttonCjsPath = 'packages/react-components/react-button/library/lib-commonjs/index.cjs';

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const publicKeyB64Der = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
const privateKeyB64Pem = Buffer.from(privateKeyPem, 'utf8').toString('base64');

const buildJsPolicy = getTaskPolicy(buildJsTaskId);
const typeCheckPolicy = getTaskPolicy(typeCheckTaskId);
const lintPolicy = getTaskPolicy('react-button:lint');
const testPolicy = getTaskPolicy('react-button:test');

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

const rawBuildJs = tar([{ name: buttonLibPath }, { name: buttonCjsPath }]);
const { normalizedBuffer: buildJsArchive } = validateAndNormalizeArchive(rawBuildJs, { policy: buildJsPolicy });
const buildJsManifest = signManifest(buildJsArchive, {
  hash: buildJsHash,
  taskId: buildJsTaskId,
  platform,
  privateKey,
});

const rawTypeCheck = tar([]);
const { normalizedBuffer: typeCheckArchive } = validateAndNormalizeArchive(rawTypeCheck, { policy: typeCheckPolicy });
const typeCheckManifest = signManifest(typeCheckArchive, {
  hash: typeCheckHash,
  taskId: typeCheckTaskId,
  platform,
  privateKey,
});

describe('Nx policy manifest', () => {
  it('matches committed policy-manifest.json deterministically', () => {
    const committedPath = join(scripts, 'policy-manifest.json');
    const committed = formatPolicyManifest(JSON.parse(readFileSync(committedPath, 'utf8')));
    const generated = formatPolicyManifest(generatePolicyManifest(workspaceRoot));
    expect(committed).toBe(generated);

    const manifest = loadPolicyManifest();
    expect(manifest.policyVersion).toBe(POLICY_VERSION);
    expect(Object.keys(manifest.tasks).every(id => !id.endsWith(':build'))).toBe(true);
  });

  it('registers eligible vNext library targets and excludes build, stories, migration, and special packages', () => {
    expect(buildJsPolicy).toEqual({
      kind: 'files',
      projectRoot: 'packages/react-components/react-button/library',
      outputs: [
        'packages/react-components/react-button/library/lib',
        'packages/react-components/react-button/library/lib-commonjs',
      ],
      requiredOutputs: [
        'packages/react-components/react-button/library/lib',
        'packages/react-components/react-button/library/lib-commonjs',
      ],
    });
    expect(typeCheckPolicy).toEqual({
      kind: 'success-only',
      projectRoot: 'packages/react-components/react-button/library',
      outputs: [],
      requiredOutputs: [],
    });
    expect(lintPolicy?.kind).toBe('success-only');
    expect(testPolicy?.kind).toBe('success-only');
    expect(getTaskPolicy('tokens:build-js')?.kind).toBe('files');

    // Explicitly excluded targets and projects
    expect(getTaskPolicy('react-button:build')).toBeNull();
    expect(getTaskPolicy('react-utilities:build')).toBeNull();
    expect(getTaskPolicy('react-button-stories:type-check')).toBeNull();
    expect(getTaskPolicy('react-migration-v0-v9:build-js')).toBeNull();
    expect(getTaskPolicy('react-migration-v8-v9:type-check')).toBeNull();
    expect(getTaskPolicy('react-storybook-addon:build-js')).toBeNull();
    expect(getTaskPolicy('theme-designer:type-check')).toBeNull();

    // Non-two-directory JS producers excluded from build-js
    expect(getTaskPolicy('react-components:build-js')).toBeNull();
    expect(getTaskPolicy('react-jsx-runtime:build-js')).toBeNull();
    expect(getTaskPolicy('react-portal-compat:build-js')).toBeNull();
    expect(getTaskPolicy('react-components:type-check')?.kind).toBe('success-only');
  });
});

describe('Nx archive validation and Ed25519 manifest signing', () => {
  it('preserves output bytes, strips terminal text, and normalizes modes for kind=files', () => {
    const result = validateAndNormalizeArchive(rawBuildJs, { policy: buildJsPolicy });
    expect(result.archiveKind).toBe('files');
    expect(result.normalizedBuffer[9]).toBe(0xff);
    const bytes = gunzipSync(result.normalizedBuffer);
    expect(bytes.includes('output')).toBe(true);
    expect(bytes.includes('private log')).toBe(false);
    expect(bytes.includes('0007777')).toBe(false);
    expect(bytes.includes('0000644')).toBe(true);
  });

  it('rejects partial build-js archives missing a required output directory', () => {
    const onlyLib = tar([{ name: buttonLibPath }]);
    expect(() => validateAndNormalizeArchive(onlyLib, { policy: buildJsPolicy })).toThrow(/Missing required output/);
    const onlyCjs = tar([{ name: buttonCjsPath }]);
    expect(() => validateAndNormalizeArchive(onlyCjs, { policy: buildJsPolicy })).toThrow(/Missing required output/);
    // Empty (success-only) archive is rejected for build-js
    expect(() => validateAndNormalizeArchive(rawTypeCheck, { policy: buildJsPolicy })).toThrow(/Missing task outputs/);
  });

  it('accepts strict success-only archives for type-check/lint/test and rejects any extra file or directory', () => {
    for (const policy of [typeCheckPolicy, lintPolicy, testPolicy]) {
      const result = validateAndNormalizeArchive(rawTypeCheck, { policy });
      expect(result.archiveKind).toBe('success-only');
      const bytes = gunzipSync(result.normalizedBuffer);
      expect(bytes.includes('private log')).toBe(false);

      expect(() => validateAndNormalizeArchive(tar([{ name: buttonLibPath }]), { policy })).toThrow(
        /Unexpected archive entry for success-only task/,
      );
      expect(() =>
        validateAndNormalizeArchive(
          tar([{ name: 'packages/react-components/react-button/library/lib', data: Buffer.alloc(0), type: '5' }]),
          { policy },
        ),
      ).toThrow(/Unexpected archive entry for success-only task/);
      expect(() => validateAndNormalizeArchive(tar([], 1), { policy })).toThrow(/exit code/);
    }
  });

  it('classifies unclassified-candidate archives cleanly for record mode', () => {
    const allowedRoots = getAllowedCandidateOutputs();
    const filesRes = validateAndNormalizeArchive(rawBuildJs, { kind: 'unclassified-candidate', allowedRoots });
    expect(filesRes.archiveKind).toBe('files');
    const successRes = validateAndNormalizeArchive(rawTypeCheck, { kind: 'unclassified-candidate', allowedRoots });
    expect(successRes.archiveKind).toBe('success-only');

    expect(() =>
      validateAndNormalizeArchive(tar([{ name: 'packages/react-components/react-button/library/dist/index.d.ts' }]), {
        kind: 'unclassified-candidate',
        allowedRoots,
      }),
    ).toThrow(/Undeclared/);
  });

  it.each(['1', '2', '3', '4', '6', 'x'])('rejects unsupported tar type %s', type => {
    expect(() =>
      validateAndNormalizeArchive(tar([{ name: buttonLibPath, type }, { name: buttonCjsPath }]), {
        policy: buildJsPolicy,
      }),
    ).toThrow(/type/);
  });

  it.each([
    '/packages/react-components/react-button/library/lib/file',
    '../packages/react-components/react-button/library/lib/file',
    'packages/react-components/react-button/library/lib/../../file',
    'packages/react-components/react-button/library/lib/..\\file',
    'packages/react-components/react-button/library/lib/.github/workflows/test.yml',
    'packages/react-components/react-button/library/lib/node_modules/file',
    'packages/react-components/react-button/library/lib/.git/hooks/run',
    'packages/react-components/react-button/library/lib/.yarn/config',
    'packages/react-components/react-button/library/lib/package.json',
    'packages/react-components/react-button/library/lib/.env',
    'packages/react-components/react-button/library/lib/private.key',
    'packages/react-components/react-button/library/etc/react-button.api.md',
    'packages/react-components/react-button/library/lib/react-button.api.md',
    'packages/react-components/react-button/library/dist/index.d.ts',
    'packages/react-components/react-button/library/src/index.ts',
  ])('rejects unsafe or disallowed path %s', name => {
    expect(() =>
      validateAndNormalizeArchive(tar([{ name }, { name: buttonLibPath }, { name: buttonCjsPath }]), {
        policy: buildJsPolicy,
      }),
    ).toThrow();
  });

  it('rejects duplicate files, file/directory collisions, bad checksums, nonzero exits, and oversize payloads', () => {
    expect(() =>
      validateAndNormalizeArchive(tar([{ name: buttonLibPath }, { name: buttonLibPath }, { name: buttonCjsPath }]), {
        policy: buildJsPolicy,
      }),
    ).toThrow(/Duplicate/);
    expect(() =>
      validateAndNormalizeArchive(
        tar([{ name: buttonLibPath }, { name: `${buttonLibPath}/nested` }, { name: buttonCjsPath }]),
        { policy: buildJsPolicy },
      ),
    ).toThrow(/directory/);
    expect(() =>
      validateAndNormalizeArchive(tar([{ name: buttonLibPath }, { name: buttonCjsPath }], 1), {
        policy: buildJsPolicy,
      }),
    ).toThrow(/exit code/);

    const corrupted = gunzipSync(rawBuildJs);
    corrupted[0]++;
    expect(() => validateAndNormalizeArchive(gzipSync(corrupted), { policy: buildJsPolicy })).toThrow(/checksum/);

    const large = tar([{ name: buttonLibPath, data: Buffer.alloc(16384) }, { name: buttonCjsPath }]);
    expect(() => validateAndNormalizeArchive(large, { policy: buildJsPolicy, maxBytes: 10 })).toThrow(/limit/);
    expect(() => validateAndNormalizeArchive(large, { policy: buildJsPolicy, maxBytes: 4096 })).toThrow();
  });

  it('binds policyVersion, platform, taskId, kind, hash, and digest to Ed25519 signature', () => {
    expect(() =>
      verifyManifest(buildJsManifest, buildJsArchive, { hash: buildJsHash, platform, publicKey: publicKeyPem }),
    ).not.toThrow();

    // Also accepts base64-encoded PEM private keys and base64 DER public keys
    const signedFromB64 = signManifest(typeCheckArchive, {
      hash: typeCheckHash,
      taskId: typeCheckTaskId,
      platform,
      privateKey: privateKeyB64Pem,
    });
    expect(() =>
      verifyManifest(signedFromB64, typeCheckArchive, { hash: typeCheckHash, platform, publicKey: publicKeyB64Der }),
    ).not.toThrow();

    // Platform mismatch rejected
    expect(() =>
      verifyManifest(buildJsManifest, buildJsArchive, { hash: buildJsHash, platform: otherPlatform, publicKey }),
    ).toThrow(/platform mismatch/i);

    // Policy version mismatch rejected
    expect(() =>
      verifyManifest({ ...buildJsManifest, policyVersion: 1 }, buildJsArchive, {
        hash: buildJsHash,
        platform,
        publicKey,
      }),
    ).toThrow(/policy version mismatch/i);

    // Unregistered build task rejected at both sign and verify
    expect(() =>
      signManifest(buildJsArchive, { hash: buildJsHash, taskId: 'react-button:build', platform, privateKey }),
    ).toThrow(/Unapproved/);
    expect(() =>
      verifyManifest({ ...buildJsManifest, taskId: 'react-button:build' }, buildJsArchive, {
        hash: buildJsHash,
        platform,
        publicKey,
      }),
    ).toThrow(/Unapproved/);

    // Hash and digest tampering rejected
    expect(() =>
      verifyManifest(buildJsManifest, buildJsArchive, { hash: `${buildJsHash}0`, platform, publicKey }),
    ).toThrow(/hash mismatch/i);
    expect(() => verifyManifest(buildJsManifest, rawBuildJs, { hash: buildJsHash, platform, publicKey })).toThrow(
      /digest/i,
    );
  });
});

describe('Nx loopback cache server and publisher', () => {
  let workDir: string;
  let recordDir: string;
  let stageDir: string;
  let upstream: Server;
  let readUrl: string;
  let requests: string[];
  let objects: Map<string, Buffer>;
  let upstreamStatusOverride: number | null;
  let upstreamDelayMs: number;
  let activeUpstream: number;
  let peakUpstream: number;
  let cache: Awaited<ReturnType<typeof startCacheServer>> | undefined;
  let secondCache: Awaited<ReturnType<typeof startCacheServer>> | undefined;

  const buildJsEndpoint = `/v1/cache/${buildJsHash}`;
  const typeCheckEndpoint = `/v1/cache/${typeCheckHash}`;
  const buildJsObjectPrefix = `/v${POLICY_VERSION}/cache/${buildJsHash}`;
  const typeCheckObjectPrefix = `/v${POLICY_VERSION}/cache/${typeCheckHash}`;

  beforeEach(async () => {
    workDir = resolve(__dirname, `nx-cache-${randomUUID()}`);
    recordDir = join(workDir, 'records');
    stageDir = join(workDir, 'staged');
    mkdirSync(recordDir, { recursive: true });
    requests = [];
    upstreamStatusOverride = null;
    upstreamDelayMs = 0;
    activeUpstream = 0;
    peakUpstream = 0;
    objects = new Map([
      [`${buildJsObjectPrefix}.json`, Buffer.from(JSON.stringify(buildJsManifest))],
      [`${buildJsObjectPrefix}.tar.gz`, buildJsArchive],
      [`${typeCheckObjectPrefix}.json`, Buffer.from(JSON.stringify(typeCheckManifest))],
      [`${typeCheckObjectPrefix}.tar.gz`, typeCheckArchive],
    ]);
    upstream = createServer((request, response) => {
      requests.push(`${request.method} ${request.url}`);
      activeUpstream++;
      if (activeUpstream > peakUpstream) {
        peakUpstream = activeUpstream;
      }
      const finish = () => {
        activeUpstream--;
        if (upstreamStatusOverride !== null) {
          response.writeHead(upstreamStatusOverride);
          response.end();
          return;
        }
        const body = objects.get(request.url!);
        response.writeHead(body ? 200 : 404);
        response.end(body);
      };
      if (upstreamDelayMs > 0) {
        setTimeout(finish, upstreamDelayMs);
      } else {
        finish();
      }
    });
    await new Promise<void>(done => {
      upstream.listen(0, '127.0.0.1', done);
    });
    const address = upstream.address();
    if (!address || typeof address === 'string') {
      throw new Error('Missing loopback address');
    }
    readUrl = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    await cache?.close();
    cache = undefined;
    await secondCache?.close();
    secondCache = undefined;
    await new Promise<void>(done => {
      upstream.close(() => done());
    });
    rmSync(workDir, { recursive: true, force: true });
  });

  it('exposes /health, serves verified hits for files and success-only, and rejects PUT in read-only mode', async () => {
    const statsFile = join(workDir, 'stats.json');
    cache = await startCacheServer({ mode: 'read-only', platform, readUrl, publicKey: publicKeyPem, statsFile });

    const health = await fetch(`${cache.url}/health`);
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({ ok: true, mode: 'read-only', platform });

    expect((await fetch(cache.url + buildJsEndpoint, { method: 'PUT', body: new Uint8Array(rawBuildJs) })).status).toBe(
      403,
    );
    expect(requests).toEqual([]);

    const filesHit = await fetch(cache.url + buildJsEndpoint);
    expect(filesHit.status).toBe(200);
    expect(Buffer.from(await filesHit.arrayBuffer())).toEqual(buildJsArchive);

    const successOnlyHit = await fetch(cache.url + typeCheckEndpoint);
    expect(successOnlyHit.status).toBe(200);
    expect(Buffer.from(await successOnlyHit.arrayBuffer())).toEqual(typeCheckArchive);

    expect(cache.getStats()).toMatchObject({
      remoteHits: 2,
      misses: 0,
      rejected: 0,
      readOnlyPutRejected: 1,
      restoredBytes: buildJsArchive.length + typeCheckArchive.length,
    });

    await cache.close();
    cache = undefined;
    expect(JSON.parse(readFileSync(statsFile, 'utf8'))).toMatchObject({ remoteHits: 2, readOnlyPutRejected: 1 });
  });

  it('rejects bad signature, corrupt gzip, partial build-js, extra success-only file, and platform mismatch', async () => {
    cache = await startCacheServer({ mode: 'read-only', platform, readUrl, publicKey });
    const url = cache.url + buildJsEndpoint;

    // Bad signature
    objects.set(
      `${buildJsObjectPrefix}.json`,
      Buffer.from(JSON.stringify({ ...buildJsManifest, signature: 'invalid' })),
    );
    expect((await fetch(url)).status).toBe(404);

    // Corrupt gzip
    objects.set(`${buildJsObjectPrefix}.json`, Buffer.from(JSON.stringify(buildJsManifest)));
    objects.set(`${buildJsObjectPrefix}.tar.gz`, Buffer.from('bad gzip'));
    expect((await fetch(url)).status).toBe(404);

    // Signed partial build-js (missing lib-commonjs/)
    const partial = tar([{ name: buttonLibPath }]);
    objects.set(`${buildJsObjectPrefix}.tar.gz`, partial);
    objects.set(
      `${buildJsObjectPrefix}.json`,
      Buffer.from(
        JSON.stringify(signManifest(partial, { hash: buildJsHash, taskId: buildJsTaskId, platform, privateKey })),
      ),
    );
    expect((await fetch(url)).status).toBe(404);

    // Signed extra file in success-only target
    objects.set(`${typeCheckObjectPrefix}.tar.gz`, buildJsArchive);
    objects.set(
      `${typeCheckObjectPrefix}.json`,
      Buffer.from(
        JSON.stringify(
          signManifest(buildJsArchive, { hash: typeCheckHash, taskId: typeCheckTaskId, platform, privateKey }),
        ),
      ),
    );
    expect((await fetch(cache.url + typeCheckEndpoint)).status).toBe(404);

    // Valid signature for wrong platform
    const wrongPlatformManifest = signManifest(buildJsArchive, {
      hash: buildJsHash,
      taskId: buildJsTaskId,
      platform: otherPlatform,
      privateKey,
    });
    objects.set(`${buildJsObjectPrefix}.tar.gz`, buildJsArchive);
    objects.set(`${buildJsObjectPrefix}.json`, Buffer.from(JSON.stringify(wrongPlatformManifest)));
    expect((await fetch(url)).status).toBe(404);

    // Rejections must NOT open the transport circuit breaker
    expect(cache.getStats()).toMatchObject({
      remoteHits: 0,
      rejected: 5,
      failures: 0,
      circuitOpen: false,
    });
  });

  it('opens the circuit breaker on transport/5xx failures and enforces maxConcurrency', async () => {
    upstreamDelayMs = 40;
    cache = await startCacheServer({ mode: 'read-only', platform, readUrl, publicKey, maxConcurrency: 2 });
    const responses = await Promise.all(Array.from({ length: 6 }, () => fetch(cache!.url + buildJsEndpoint)));
    expect(responses.every(res => res.status === 200)).toBe(true);
    expect(peakUpstream).toBeLessThanOrEqual(2);
    await cache.close();

    upstreamDelayMs = 0;
    upstreamStatusOverride = 503;
    requests = [];
    cache = await startCacheServer({ mode: 'read-only', platform, readUrl, publicKey, failureThreshold: 2 });
    for (let i = 0; i < 3; i++) {
      expect((await fetch(cache.url + buildJsEndpoint)).status).toBe(404);
    }
    expect(requests).toHaveLength(2);
    expect(cache.getStats()).toMatchObject({ circuitOpen: true, failures: 2, circuitSkips: 1 });
  });

  it('never replays unclassified candidates from recordDir on GET, but serves verified read-through hits', async () => {
    // 1. Record mode WITHOUT readUrl: recorded candidate is persisted but NEVER replayed on GET
    cache = await startCacheServer({ mode: 'record', platform, recordDir });
    const url = cache.url + buildJsEndpoint;
    expect(
      (await fetch(`${cache.url}/v1/cache/invalid`, { method: 'PUT', body: new Uint8Array(rawBuildJs) })).status,
    ).toBe(403);
    expect((await fetch(url, { method: 'PUT', body: new Uint8Array(rawBuildJs) })).status).toBe(200);
    expect((await fetch(url, { method: 'PUT', body: new Uint8Array(rawBuildJs) })).status).toBe(409);
    expect(readFileSync(join(recordDir, `${buildJsHash}.tar.gz`))).toEqual(buildJsArchive);
    expect(JSON.parse(readFileSync(join(recordDir, `${buildJsHash}.meta.json`), 'utf8'))).toMatchObject({
      hash: buildJsHash,
      platform,
      policyVersion: POLICY_VERSION,
      archiveKind: 'files',
    });

    // Staging trap regression: GET must return 404 (never replay unverified local recordDir!)
    expect((await fetch(url)).status).toBe(404);
    expect(cache.getStats()).toMatchObject({ recordedCandidates: 1, recordedRejected: 2, remoteHits: 0, misses: 1 });
    await cache.close();

    // 2. Record mode WITH readUrl + publicKey: verified upstream read-through works while local-only entries still miss
    const localOnlyHash = '99999999999999999999';
    cache = await startCacheServer({ mode: 'record', platform, recordDir, readUrl, publicKey });
    expect(
      (await fetch(`${cache.url}/v1/cache/${localOnlyHash}`, { method: 'PUT', body: new Uint8Array(rawTypeCheck) }))
        .status,
    ).toBe(200);
    expect((await fetch(`${cache.url}/v1/cache/${localOnlyHash}`)).status).toBe(404);

    const readThroughHit = await fetch(cache.url + typeCheckEndpoint);
    expect(readThroughHit.status).toBe(200);
    expect(Buffer.from(await readThroughHit.arrayBuffer())).toEqual(typeCheckArchive);
    expect(cache.getStats()).toMatchObject({ remoteHits: 1, recordedCandidates: 1 });
  });

  it('completes full cold record -> stage-filter -> publish -> cold consumer round-trip for files and success-only', async () => {
    objects.clear();

    // 1. Cold recorder receives both build-js (files) and type-check (success-only)
    cache = await startCacheServer({ mode: 'record', platform, recordDir });
    expect((await fetch(cache.url + buildJsEndpoint, { method: 'PUT', body: new Uint8Array(rawBuildJs) })).status).toBe(
      200,
    );
    expect(
      (await fetch(cache.url + typeCheckEndpoint, { method: 'PUT', body: new Uint8Array(rawTypeCheck) })).status,
    ).toBe(200);
    await cache.close();
    cache = undefined;

    const telemetryFile = join(workDir, 'tasks.jsonl');
    writeFileSync(telemetryFile, [buildJsTask, typeCheckTask].map(t => JSON.stringify(t)).join('\n') + '\n');

    // 2. Pre-upload stage-filter validates both candidates against exact policy-manifest.json entries
    const stageSummary = await stageFilterCandidates({ recordDir, telemetryFile, outDir: stageDir, platform });
    expect(stageSummary).toMatchObject({
      platform,
      policyVersion: POLICY_VERSION,
      approved: 2,
      rejected: 0,
      skipped: 0,
      budgetSkipped: 0,
    });
    expect(existsSync(join(stageDir, 'stage-summary.json'))).toBe(true);
    expect(existsSync(join(stageDir, `${buildJsHash}.tar.gz`))).toBe(true);
    expect(existsSync(join(stageDir, `${typeCheckHash}.tar.gz`))).toBe(true);

    // 3. Publisher independently re-validates, signs with platform + policyVersion, and publishes blob-first/manifest-last
    const putOrder: string[] = [];
    const putObject = jest.fn(async (key: string, body: Buffer, headers: Record<string, string>) => {
      expect(headers).toEqual({ 'If-None-Match': '*' });
      putOrder.push(key);
      objects.set(`/${key}`, Buffer.from(body));
      return { status: 201 };
    });
    const pubResult = await publishCandidates({
      recordDir: stageDir,
      telemetryFile: join(stageDir, 'tasks.jsonl'),
      platform,
      privateKey: privateKeyPem,
      putObject,
      maxConcurrency: 2,
    });
    expect(pubResult).toMatchObject({ published: 2, skipped: 0, platform, policyVersion: POLICY_VERSION });
    expect(putOrder.indexOf(`v2/cache/${buildJsHash}.tar.gz`)).toBeLessThan(
      putOrder.indexOf(`v2/cache/${buildJsHash}.json`),
    );
    expect(putOrder.indexOf(`v2/cache/${typeCheckHash}.tar.gz`)).toBeLessThan(
      putOrder.indexOf(`v2/cache/${typeCheckHash}.json`),
    );

    // 4. Cold read-only consumer verifies and serves both entries
    secondCache = await startCacheServer({ mode: 'read-only', platform, readUrl, publicKey: publicKeyPem });
    const coldBuildJs = await fetch(secondCache.url + buildJsEndpoint);
    expect(coldBuildJs.status).toBe(200);
    expect(Buffer.from(await coldBuildJs.arrayBuffer())).toEqual(buildJsArchive);

    const coldTypeCheck = await fetch(secondCache.url + typeCheckEndpoint);
    expect(coldTypeCheck.status).toBe(200);
    expect(Buffer.from(await coldTypeCheck.arrayBuffer())).toEqual(typeCheckArchive);
    expect(secondCache.getStats()).toMatchObject({ remoteHits: 2, misses: 0, rejected: 0 });
  });

  it('rejects ambiguous telemetry, corrupt/missing telemetry, policy mismatches, and enforces staging budgets', async () => {
    const telemetryFile = join(workDir, 'tasks.jsonl');

    // Missing telemetry exits non-zero / rejects
    await expect(
      stageFilterCandidates({ recordDir, telemetryFile: join(workDir, 'missing.jsonl'), outDir: stageDir, platform }),
    ).rejects.toThrow();

    // Corrupt JSONL rejects
    writeFileSync(telemetryFile, '{not valid json\n');
    await expect(stageFilterCandidates({ recordDir, telemetryFile, outDir: stageDir, platform })).rejects.toThrow(
      /Invalid telemetry JSON/,
    );

    // Ambiguous hash -> two different tasks rejects
    writeFileSync(
      telemetryFile,
      [buildJsTask, { ...buildJsTask, taskId: 'tokens:build-js', project: 'tokens' }]
        .map(t => JSON.stringify(t))
        .join('\n') + '\n',
    );
    await expect(stageFilterCandidates({ recordDir, telemetryFile, outDir: stageDir, platform })).rejects.toThrow(
      /Ambiguous task hash/,
    );

    // Stage-filter rejects unregistered (:build), partial build-js, extra file in type-check, and skips cache hits/failures
    const partialHash = '11111111111111111111';
    const buildHash = '22222222222222222222';
    const badSuccessOnlyHash = '33333333333333333333';
    const hitHash = '44444444444444444444';
    const failedHash = '55555555555555555555';

    writeFileSync(join(recordDir, `${buildJsHash}.tar.gz`), rawBuildJs);
    writeFileSync(join(recordDir, `${typeCheckHash}.tar.gz`), rawTypeCheck);
    writeFileSync(join(recordDir, `${partialHash}.tar.gz`), tar([{ name: buttonLibPath }]));
    writeFileSync(join(recordDir, `${buildHash}.tar.gz`), rawBuildJs);
    writeFileSync(join(recordDir, `${badSuccessOnlyHash}.tar.gz`), rawBuildJs);
    writeFileSync(join(recordDir, `${hitHash}.tar.gz`), rawTypeCheck);
    writeFileSync(join(recordDir, `${failedHash}.tar.gz`), rawBuildJs);

    writeFileSync(
      telemetryFile,
      [
        buildJsTask,
        typeCheckTask,
        { hash: partialHash, taskId: buildJsTaskId, project: 'react-button', target: 'build-js', status: 'success' },
        { hash: buildHash, taskId: 'react-button:build', project: 'react-button', target: 'build', status: 'success' },
        {
          hash: badSuccessOnlyHash,
          taskId: typeCheckTaskId,
          project: 'react-button',
          target: 'type-check',
          status: 'success',
        },
        {
          hash: hitHash,
          taskId: typeCheckTaskId,
          project: 'react-button',
          target: 'type-check',
          status: 'remote-cache',
        },
        { hash: failedHash, taskId: buildJsTaskId, project: 'react-button', target: 'build-js', status: 'failure' },
      ]
        .map(t => JSON.stringify(t))
        .join('\n') + '\n',
    );

    const filtered = await stageFilterCandidates({ recordDir, telemetryFile, outDir: stageDir, platform });
    expect(filtered).toMatchObject({ approved: 2, rejected: 3, skipped: 2, budgetSkipped: 0 });

    // Budget ceiling: maxCandidates = 1
    const cappedCountDir = join(workDir, 'capped-count');
    const cappedCount = await stageFilterCandidates({
      recordDir,
      telemetryFile,
      outDir: cappedCountDir,
      platform,
      maxCandidates: 1,
    });
    expect(cappedCount).toMatchObject({ approved: 1, budgetSkipped: 1 });

    // Budget ceiling: maxTotalBytes smaller than combined size of 2 normalized archives
    const cappedBytesDir = join(workDir, 'capped-bytes');
    const cappedBytes = await stageFilterCandidates({
      recordDir,
      telemetryFile,
      outDir: cappedBytesDir,
      platform,
      maxTotalBytes: Math.min(buildJsArchive.length, typeCheckArchive.length) + 10,
    });
    expect(cappedBytes.approved).toBe(1);
    expect(cappedBytes.budgetSkipped).toBe(1);
    expect(cappedBytes.totalApprovedBytes).toBeLessThanOrEqual(
      Math.min(buildJsArchive.length, typeCheckArchive.length) + 10,
    );
  });

  it('handles verified all-hit / empty runs cleanly (exit 0), detects tampered artifacts, and rejects digest conflicts', async () => {
    const telemetryFile = join(workDir, 'all-hits.jsonl');
    writeFileSync(
      telemetryFile,
      JSON.stringify({ ...typeCheckTask, status: 'remote-cache' }) +
        '\n' +
        JSON.stringify({ ...buildJsTask, status: 'local-cache' }) +
        '\n',
    );

    // Stage-filter CLI exits 0 on all-hit run with 0 approved candidates, even with --require-telemetry
    const cliOut = execFileSync(
      process.execPath,
      [
        join(scripts, 'publish.js'),
        '--stage-filter',
        '--require-telemetry',
        `--record-dir=${recordDir}`,
        `--telemetry-file=${telemetryFile}`,
        `--out-dir=${stageDir}`,
        `--platform=${platform}`,
      ],
      { encoding: 'utf8' },
    );
    expect(JSON.parse(cliOut)).toMatchObject({ approved: 0, cacheHitTasks: 2 });

    // --require-telemetry fails loudly when a non-empty recording run produced zero telemetry records
    const emptyTelemetryFile = join(workDir, 'empty.jsonl');
    writeFileSync(emptyTelemetryFile, '');
    await expect(
      stageFilterCandidates({
        recordDir,
        telemetryFile: emptyTelemetryFile,
        outDir: join(workDir, 'empty-stage'),
        platform,
        requireTelemetry: true,
      }),
    ).rejects.toThrow(/zero task records/i);

    // Publish exits cleanly with 0 uploads when all tasks were hits
    const putObject = jest.fn();
    await expect(
      publishCandidates({
        recordDir: stageDir,
        telemetryFile: join(stageDir, 'tasks.jsonl'),
        platform,
        privateKey,
        putObject,
      }),
    ).resolves.toMatchObject({ published: 0, skipped: 0 });
    expect(putObject).not.toHaveBeenCalled();

    // Publisher refuses tampered pre-filtered artifact before uploading anything
    writeFileSync(join(stageDir, `${buildJsHash}.tar.gz`), tar([{ name: buttonLibPath }]));
    writeFileSync(join(stageDir, 'tasks.jsonl'), JSON.stringify(buildJsTask) + '\n');
    await expect(
      publishCandidates({
        recordDir: stageDir,
        telemetryFile: join(stageDir, 'tasks.jsonl'),
        platform,
        privateKey,
        putObject,
      }),
    ).rejects.toThrow(/Missing required output/);
    expect(putObject).not.toHaveBeenCalled();

    // Identical existing object on 412 succeeds; digest conflict on 409 aborts before manifest PUT
    writeFileSync(join(stageDir, `${buildJsHash}.tar.gz`), rawBuildJs);
    putObject.mockImplementation((_key: string, body: Buffer) => ({ status: 412, existingDigest: sha256(body) }));
    await expect(
      publishCandidates({
        recordDir: stageDir,
        telemetryFile: join(stageDir, 'tasks.jsonl'),
        platform,
        privateKey,
        putObject,
      }),
    ).resolves.toMatchObject({ published: 1 });

    putObject.mockClear().mockReturnValue({ status: 409, existingDigest: sha256(Buffer.from('different')) });
    await expect(
      publishCandidates({
        recordDir: stageDir,
        telemetryFile: join(stageDir, 'tasks.jsonl'),
        platform,
        privateKey,
        putObject,
      }),
    ).rejects.toThrow(/Digest conflict/);
    expect(putObject).toHaveBeenCalledTimes(1);

    // Concurrent publisher stops claiming queued candidates once a worker fails
    const stopDir = join(workDir, 'stop-on-error');
    mkdirSync(stopDir, { recursive: true });
    const thirdHash = 'ffffffffffffffffffff';
    writeFileSync(join(stopDir, `${buildJsHash}.tar.gz`), rawBuildJs);
    writeFileSync(join(stopDir, `${typeCheckHash}.tar.gz`), rawTypeCheck);
    writeFileSync(join(stopDir, `${thirdHash}.tar.gz`), rawTypeCheck);
    writeFileSync(
      join(stopDir, 'tasks.jsonl'),
      [buildJsTask, typeCheckTask, { ...typeCheckTask, hash: thirdHash }].map(t => JSON.stringify(t)).join('\n') + '\n',
    );
    const seenKeys: string[] = [];
    const failingPut = jest.fn(async (key: string) => {
      seenKeys.push(key);
      if (seenKeys.length === 1) {
        throw new Error('simulated transport failure');
      }
      await new Promise<void>(done => {
        setTimeout(done, 15);
      });
      return { status: 201 };
    });
    await expect(
      publishCandidates({
        recordDir: stopDir,
        telemetryFile: join(stopDir, 'tasks.jsonl'),
        platform,
        privateKey,
        putObject: failingPut,
        maxConcurrency: 2,
      }),
    ).rejects.toThrow(/simulated transport failure/);
    // Third queued candidate must never start after worker 1 fails
    const startedHashes = new Set(seenKeys.map(key => key.split('/').pop()!.split('.')[0]));
    expect(startedHashes.size).toBeLessThanOrEqual(2);
    expect(startedHashes.has(thirdHash)).toBe(false);
  });
});

describe('Nx cache metrics summary', () => {
  it('separates hit classes, server stats, and renders Observed task duration without claiming time saved', () => {
    const records = [
      { ...buildJsTask, startTime: 0, endTime: 2000 },
      { ...buildJsTask, startTime: 1000, endTime: 3000 },
      { ...typeCheckTask, status: 'remote-cache', startTime: 3000, endTime: 3500 },
      { ...typeCheckTask, hash: 'aaaaaaaaaaaaaaaaaaaa', status: 'local-cache', startTime: 3500, endTime: 3600 },
      { ...buildJsTask, hash: 'bbbbbbbbbbbbbbbbbbbb', status: 'failure', startTime: 3600, endTime: 4000 },
    ];
    const metrics = summarize(
      records.map(record => JSON.stringify(record)).join('\n'),
      {
        remoteHits: 1,
        misses: 2,
        rejected: 1,
        failures: 0,
        circuitSkips: 0,
        restoredBytes: 2 * 1024 * 1024,
        remoteRetrieveMs: 1200,
      },
      { jobLabel: 'PR Build', mode: 'read-only' },
    );

    expect(metrics).toMatchObject({
      jobLabel: 'PR Build',
      mode: 'read-only',
      remoteCacheHits: 1,
      localCacheHits: 1,
      executedSuccess: 2,
      executedFailure: 1,
      uniqueExecutedHashes: 2,
      duplicateExecutions: 1,
      observedTaskDurationSeconds: 4,
      observedExecutedDurationSeconds: 3.4,
      observedRestoredDurationSeconds: 0.6,
      remoteRetrieveSeconds: 1.2,
      serverStatsAvailable: true,
      misses: 2,
      rejected: 1,
      failures: 0,
      circuitSkips: 0,
      restoredMiB: 2,
    });

    const rendered = markdown(metrics);
    expect(rendered).toContain('### Nx cache — PR Build (`read-only`)');
    expect(rendered).toContain('| Remote cache hits | 1 |');
    expect(rendered).toContain('| Local cache hits | 1 |');
    expect(rendered).toContain('| Fresh executions (success) | 2 |');
    expect(rendered).toContain('| Failed tasks | 1 |');
    expect(rendered).toContain('| Observed task duration | 4s (executing: 3.4s, Nx post-fetch: 0.6s) |');
    expect(rendered).toContain('| Server remote retrieval time (cumulative) | 1.2s |');
    expect(rendered).toContain('| Restored volume | 2.00 MiB |');
    expect(rendered.toLowerCase()).not.toContain('time saved');
  });

  it('renders cleanly in telemetry-only mode when server stats are absent', () => {
    const metrics = summarize(
      JSON.stringify({ ...typeCheckTask, status: 'local-cache', startTime: 0, endTime: 500 }),
      null,
      { jobLabel: 'Telemetry Run', mode: 'telemetry-only' },
    );
    expect(metrics).toMatchObject({
      mode: 'telemetry-only',
      serverStatsAvailable: false,
      localCacheHits: 1,
      remoteCacheHits: 0,
      restoredMiB: null,
    });
    const rendered = markdown(metrics);
    expect(rendered).toContain('### Nx cache — Telemetry Run (`telemetry-only`)');
    expect(rendered).toContain('| Server stats | Not collected (telemetry-only) |');
    expect(rendered).toContain('Observed task duration');
    expect(rendered.toLowerCase()).not.toContain('time saved');
  });

  it('CLI succeeds when --stats-file is omitted or points to a nonexistent file', () => {
    const tempDir = resolve(__dirname, `nx-metrics-${randomUUID()}`);
    mkdirSync(tempDir, { recursive: true });
    try {
      const telemetryFile = join(tempDir, 'tasks.jsonl');
      writeFileSync(telemetryFile, JSON.stringify({ ...buildJsTask, startTime: 100, endTime: 1100 }) + '\n');
      const stdout = execFileSync(
        process.execPath,
        [
          join(scripts, 'metrics.js'),
          `--telemetry-file=${telemetryFile}`,
          `--stats-file=${join(tempDir, 'does-not-exist.json')}`,
          '--job-label=Telemetry Only',
          '--mode=telemetry-only',
        ],
        { encoding: 'utf8', env: { ...process.env, GITHUB_STEP_SUMMARY: '' } },
      );
      expect(stdout).toContain('Telemetry Only');
      expect(stdout).toContain('Not collected (telemetry-only)');
      expect(stdout).toContain('Observed task duration');
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
