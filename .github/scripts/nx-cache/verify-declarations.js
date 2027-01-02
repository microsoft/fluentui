'use strict';

// From the workspace root: node .github/scripts/nx-cache/verify-declarations.js
// Empirically verifies all 5 declaration-input caching invariants using isolated
// NX_CACHE_DIRECTORY instances, a real loopback cache server, and reversible edits.

const { spawn, spawnSync } = require('node:child_process');
const { generateKeyPairSync, randomUUID } = require('node:crypto');
const { createServer } = require('node:http');
const { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { parseTelemetry } = require('./metrics');
const { publishCandidates, stageFilterCandidates } = require('./publish');
const { startCacheServer } = require('./server');
const { cacheKeys, sha256 } = require('./validate');

const REACT_UTILITIES_ROOT = 'packages/react-components/react-utilities';
const REACT_BUTTON_ROOT = 'packages/react-components/react-button/library';

const MUTABLE_FILES = {
  useMergedRefs: `${REACT_UTILITIES_ROOT}/src/hooks/useMergedRefs.ts`,
  reactUtilitiesApi: `${REACT_UTILITIES_ROOT}/etc/react-utilities.api.md`,
  reactUtilitiesPkg: `${REACT_UTILITIES_ROOT}/package.json`,
  buttonTest: `${REACT_BUTTON_ROOT}/src/components/Button/Button.test.tsx`,
};

function declarationDigest(root, workspaceRoot = process.cwd()) {
  const dist = join(workspaceRoot, root, 'dist');
  const files = readdirSync(dist, { recursive: true })
    .map(file => String(file).replace(/\\/g, '/'))
    .filter(file => /\.d\.[cm]?ts$/.test(file))
    .sort();
  if (!files.includes('index.d.ts')) {
    throw new Error(`Missing declarations for ${root}`);
  }
  return sha256(JSON.stringify(files.map(file => [file, sha256(readFileSync(join(dist, file)))])));
}

function getGitDiff(workspaceRoot, paths = []) {
  const args = ['diff', '--name-only', '--', ...paths];
  const result = spawnSync('git', args, { cwd: workspaceRoot, encoding: 'utf8' });
  if (result.error || result.status !== 0) {
    throw result.error ?? new Error(`git diff failed with exit code ${result.status}`);
  }
  return result.stdout
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);
}

async function startMockRemoteStore() {
  const objects = new Map();
  const server = createServer((req, res) => {
    const key = (req.url || '').replace(/^\/+/, '');
    if (req.method === 'GET') {
      const value = objects.get(key);
      if (!value) {
        res.writeHead(404, { 'Content-Length': 0 });
        res.end();
        return;
      }
      res.writeHead(200, { 'Content-Length': value.length });
      res.end(value);
      return;
    }
    res.writeHead(405, { 'Content-Length': 0 });
    res.end();
  });

  await new Promise((resolvePromise, rejectPromise) => {
    server.once('error', rejectPromise);
    server.listen(0, '127.0.0.1', () => {
      server.off('error', rejectPromise);
      resolvePromise();
    });
  });

  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}`,
    objects,
    async putObject(key, body, headers) {
      if (headers?.['If-None-Match'] === '*' && objects.has(key)) {
        return { status: 412, existingDigest: sha256(objects.get(key)) };
      }
      objects.set(key, Buffer.from(body));
      return { status: 201 };
    },
    close() {
      return new Promise((resolvePromise, rejectPromise) =>
        server.close(err => (err ? rejectPromise(err) : resolvePromise())),
      );
    },
  };
}

async function runNxTypeCheck({
  workspaceRoot,
  cacheDir,
  serverUrl,
  telemetryFile,
  extraEnv = {},
  extraArgs = [],
  allowFailure = false,
}) {
  const nxCacheDir = join(cacheDir, 'cache');
  const nxWorkspaceDataDir = join(cacheDir, 'workspace-data');
  mkdirSync(nxCacheDir, { recursive: true });
  mkdirSync(nxWorkspaceDataDir, { recursive: true });
  rmSync(telemetryFile, { force: true });

  const env = {
    ...process.env,
    NX_DAEMON: 'false',
    NX_CACHE_DIRECTORY: nxCacheDir,
    NX_WORKSPACE_DATA_DIRECTORY: nxWorkspaceDataDir,
    FLUENT_NX_TELEMETRY_FILE: telemetryFile,
    ...extraEnv,
  };
  if (serverUrl) {
    env.NX_SELF_HOSTED_REMOTE_CACHE_SERVER = serverUrl;
    env.NX_SELF_HOSTED_REMOTE_CACHE_ACCESS_TOKEN = 'loopback';
  } else {
    delete env.NX_SELF_HOSTED_REMOTE_CACHE_SERVER;
    delete env.NX_SELF_HOSTED_REMOTE_CACHE_ACCESS_TOKEN;
  }

  const args = ['nx', 'run', 'react-button:type-check', '--outputStyle=static', ...extraArgs];
  // Must use async spawn so the in-process loopback cache server stays responsive.
  const exitCode = await new Promise((resolvePromise, rejectPromise) => {
    const child = spawn('yarn', args, {
      cwd: workspaceRoot,
      stdio: 'inherit',
      env,
    });
    child.once('error', rejectPromise);
    child.once('close', (code, signal) => {
      if (signal) {
        rejectPromise(new Error(`yarn nx exited via signal ${signal}`));
        return;
      }
      resolvePromise(code ?? 1);
    });
  });

  if (!allowFailure && exitCode !== 0) {
    throw new Error(`Expected react-button:type-check to succeed, exited with status ${exitCode}`);
  }
  if (!existsSync(telemetryFile)) {
    throw new Error(`Missing telemetry file after Nx run: ${telemetryFile}`);
  }

  const tasks = parseTelemetry(readFileSync(telemetryFile, 'utf8'));
  const task = tasks.find(entry => entry.taskId === 'react-button:type-check');
  if (!task) {
    throw new Error('Telemetry did not contain react-button:type-check task');
  }
  return {
    exitCode,
    task,
    tasks,
  };
}

function mutateImplementationOnly(originalSource) {
  const anchor = 'let cleanups: (void | (() => void))[] = [];';
  if (!originalSource.includes(anchor)) {
    throw new Error('Could not find implementation anchor in useMergedRefs.ts');
  }
  return originalSource.replace(
    anchor,
    `${anchor}\n    const __verifyDeclarationNoop = 1;\n    void __verifyDeclarationNoop;`,
  );
}

function mutatePublicSignature(originalSource) {
  const anchor = 'export type RefObjectFunction<T> = React.RefObject<T | null> & ((value: T | null) => void);';
  if (!originalSource.includes(anchor)) {
    throw new Error('Could not find RefObjectFunction export in useMergedRefs.ts');
  }
  return originalSource.replace(
    anchor,
    'export type RefObjectFunction<T> = React.RefObject<T | null> & ((value: T | null) => void) & { readonly __verifyDeclarationProbe?: true };',
  );
}

function mutateDependentTypeError(originalSource) {
  return [
    "import type { RefObjectFunction as __VerifyRefObjectFunction } from '@fluentui/react-utilities';",
    originalSource,
    "const __verifyDeclarationTypeError: __VerifyRefObjectFunction<number> = 'intentional-type-error';",
    'void __verifyDeclarationTypeError;',
    '',
  ].join('\n');
}

function mutatePackageExports(originalPackageJson) {
  const parsed = JSON.parse(originalPackageJson);
  parsed.exports = {
    ...(parsed.exports || {}),
    './__verify-declaration-probe': './package.json',
  };
  return JSON.stringify(parsed, null, 2) + '\n';
}

async function verifyDeclarations({ workspaceRoot = process.cwd() } = {}) {
  const dirtyBefore = getGitDiff(workspaceRoot, Object.values(MUTABLE_FILES));
  if (dirtyBefore.length > 0) {
    throw new Error(`Refusing to run with uncommitted edits in target files: ${dirtyBefore.join(', ')}`);
  }
  const workspaceCleanBefore = getGitDiff(workspaceRoot).length === 0;

  const snapshots = new Map();
  for (const relPath of Object.values(MUTABLE_FILES)) {
    const absPath = resolve(workspaceRoot, relPath);
    snapshots.set(absPath, readFileSync(absPath, 'utf8'));
  }

  // Track only files actually mutated during the active probe so untouched workspace files
  // are never overwritten and concurrent edits are detected instead of silently discarded.
  const activeMutations = new Map();

  const applyMutation = (absPath, nextContent) => {
    const current = readFileSync(absPath, 'utf8');
    const original = snapshots.get(absPath);
    if (current !== original) {
      throw new Error(`Refusing to mutate ${absPath}: file changed concurrently outside verifier`);
    }
    writeFileSync(absPath, nextContent, 'utf8');
    activeMutations.set(absPath, { original, expected: nextContent });
  };

  const trackToolWrittenFile = absPath => {
    if (!activeMutations.has(absPath)) {
      activeMutations.set(absPath, { original: snapshots.get(absPath), expected: null });
    }
  };

  const restoreActiveMutations = ({ strict = true } = {}) => {
    const concurrentChanges = [];
    for (const [absPath, entry] of [...activeMutations.entries()]) {
      if (strict && entry.expected !== null) {
        const current = readFileSync(absPath, 'utf8');
        if (current !== entry.expected) {
          concurrentChanges.push(absPath);
          activeMutations.delete(absPath);
          continue;
        }
      }
      writeFileSync(absPath, entry.original, 'utf8');
      activeMutations.delete(absPath);
    }
    if (concurrentChanges.length > 0) {
      throw new Error(
        `Detected concurrent workspace edit during verification; preserved modified files: ${concurrentChanges.join(
          ', ',
        )}`,
      );
    }
  };

  const workDir = resolve(workspaceRoot, '.nx', `verify-declarations-${randomUUID()}`);
  mkdirSync(workDir, { recursive: true });

  const platform = `${process.platform}-${process.arch}`;
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();

  let remoteStore = null;
  let recorder = null;
  let consumer = null;

  const handleTerminationSignal = signal => {
    try {
      restoreActiveMutations({ strict: false });
      rmSync(workDir, { recursive: true, force: true });
    } finally {
      process.exit(signal === 'SIGINT' ? 130 : 143);
    }
  };
  process.once('SIGINT', handleTerminationSignal);
  process.once('SIGTERM', handleTerminationSignal);

  try {
    remoteStore = await startMockRemoteStore();

    // Prime: record and publish react-button:type-check into the local mock remote store.
    const recordDir = join(workDir, 'records');
    const stageDir = join(workDir, 'staged');
    const primeTelemetry = join(workDir, 'prime-tasks.jsonl');
    recorder = await startCacheServer({
      mode: 'record',
      platform,
      recordDir,
      statsFile: join(workDir, 'recorder-stats.json'),
    });

    const prime = await runNxTypeCheck({
      workspaceRoot,
      cacheDir: join(workDir, 'nx-cache-prime'),
      serverUrl: recorder.url,
      telemetryFile: primeTelemetry,
    });
    if (prime.task.status !== 'success') {
      throw new Error(`Expected fresh prime execution, got status=${prime.task.status}`);
    }
    const baselineHash = prime.task.hash;
    const baselineDeclDigest = declarationDigest(REACT_UTILITIES_ROOT, workspaceRoot);

    await recorder.close();
    recorder = null;

    const stageSummary = await stageFilterCandidates({
      recordDir,
      telemetryFile: primeTelemetry,
      outDir: stageDir,
      platform,
    });
    const publishSummary = await publishCandidates({
      recordDir: stageDir,
      telemetryFile: join(stageDir, 'tasks.jsonl'),
      platform,
      privateKey: privateKeyPem,
      putObject: remoteStore.putObject,
    });
    const baselineKeys = cacheKeys(baselineHash);
    if (!remoteStore.objects.has(baselineKeys.manifest) || !remoteStore.objects.has(baselineKeys.archive)) {
      throw new Error(`Baseline react-button:type-check (${baselineHash}) was not published to remote store`);
    }

    // Start verified read-only consumer proxy for Invariants 1-5.
    consumer = await startCacheServer({
      mode: 'read-only',
      platform,
      readUrl: remoteStore.url,
      publicKey: publicKeyPem,
      statsFile: join(workDir, 'consumer-stats.json'),
    });

    // Invariant 1: Clean consumer (empty local Nx cache) gets a genuine remote-cache hit.
    const inv1 = await runNxTypeCheck({
      workspaceRoot,
      cacheDir: join(workDir, 'nx-cache-inv1'),
      serverUrl: consumer.url,
      telemetryFile: join(workDir, 'inv1-tasks.jsonl'),
    });
    if (inv1.task.hash !== baselineHash || inv1.task.status !== 'remote-cache') {
      throw new Error(
        `Invariant 1 failed: expected remote-cache hit for ${baselineHash}, got status=${inv1.task.status} hash=${inv1.task.hash}`,
      );
    }
    if (consumer.getStats().remoteHits < 1) {
      throw new Error('Invariant 1 failed: loopback server recorded 0 remoteHits');
    }

    // Invariant 2: Implementation-only edit in react-utilities preserves .d.ts and achieves a cache hit.
    const useMergedRefsPath = resolve(workspaceRoot, MUTABLE_FILES.useMergedRefs);
    applyMutation(useMergedRefsPath, mutateImplementationOnly(snapshots.get(useMergedRefsPath)));
    const inv2 = await runNxTypeCheck({
      workspaceRoot,
      cacheDir: join(workDir, 'nx-cache-inv2'),
      serverUrl: consumer.url,
      telemetryFile: join(workDir, 'inv2-tasks.jsonl'),
    });
    const inv2DeclDigest = declarationDigest(REACT_UTILITIES_ROOT, workspaceRoot);
    if (inv2DeclDigest !== baselineDeclDigest) {
      throw new Error('Invariant 2 failed: implementation-only edit unexpectedly changed emitted .d.ts');
    }
    if (inv2.task.hash !== baselineHash || inv2.task.status !== 'remote-cache') {
      throw new Error(
        `Invariant 2 failed: implementation-only edit broke type-check cache hit (status=${inv2.task.status}, hash=${inv2.task.hash}, expected=${baselineHash})`,
      );
    }
    restoreActiveMutations();

    // Invariant 3: Public .d.ts signature edit in react-utilities invalidates react-button:type-check hash.
    const reactUtilitiesApiPath = resolve(workspaceRoot, MUTABLE_FILES.reactUtilitiesApi);
    applyMutation(useMergedRefsPath, mutatePublicSignature(snapshots.get(useMergedRefsPath)));
    trackToolWrittenFile(reactUtilitiesApiPath);
    const inv3 = await runNxTypeCheck({
      workspaceRoot,
      cacheDir: join(workDir, 'nx-cache-inv3'),
      serverUrl: consumer.url,
      telemetryFile: join(workDir, 'inv3-tasks.jsonl'),
      extraEnv: { __FORCE_API_MD_UPDATE__: '1' },
    });
    const inv3DeclDigest = declarationDigest(REACT_UTILITIES_ROOT, workspaceRoot);
    if (inv3DeclDigest === baselineDeclDigest) {
      throw new Error('Invariant 3 failed: public signature edit did not change emitted .d.ts');
    }
    if (inv3.task.hash === baselineHash || inv3.task.status !== 'success') {
      throw new Error(
        `Invariant 3 failed: public .d.ts edit did not invalidate cache (status=${inv3.task.status}, hash=${inv3.task.hash})`,
      );
    }
    restoreActiveMutations();

    // Invariant 4: Dependent type error introduced in react-button fails type-check cleanly.
    const buttonTestPath = resolve(workspaceRoot, MUTABLE_FILES.buttonTest);
    applyMutation(buttonTestPath, mutateDependentTypeError(snapshots.get(buttonTestPath)));
    const inv4 = await runNxTypeCheck({
      workspaceRoot,
      cacheDir: join(workDir, 'nx-cache-inv4'),
      serverUrl: consumer.url,
      telemetryFile: join(workDir, 'inv4-tasks.jsonl'),
      allowFailure: true,
    });
    if (inv4.exitCode === 0 || inv4.task.status !== 'failure' || inv4.task.hash === baselineHash) {
      throw new Error(
        `Invariant 4 failed: dependent type error did not fail type-check cleanly (exitCode=${inv4.exitCode}, status=${inv4.task.status}, hash=${inv4.task.hash})`,
      );
    }
    restoreActiveMutations();

    // Invariant 5: Package export / package.json edit invalidates react-button:type-check hash.
    const reactUtilitiesPkgPath = resolve(workspaceRoot, MUTABLE_FILES.reactUtilitiesPkg);
    applyMutation(reactUtilitiesPkgPath, mutatePackageExports(snapshots.get(reactUtilitiesPkgPath)));
    const inv5 = await runNxTypeCheck({
      workspaceRoot,
      cacheDir: join(workDir, 'nx-cache-inv5'),
      serverUrl: consumer.url,
      telemetryFile: join(workDir, 'inv5-tasks.jsonl'),
      extraArgs: ['--skip-sync'],
    });
    if (inv5.task.hash === baselineHash || inv5.task.status !== 'success') {
      throw new Error(
        `Invariant 5 failed: package.json exports edit did not invalidate cache (status=${inv5.task.status}, hash=${inv5.task.hash})`,
      );
    }
    restoreActiveMutations();

    return {
      platform,
      baselineHash,
      baselineDeclDigest,
      stagedApproved: stageSummary.approved,
      published: publishSummary.published,
      consumerStats: consumer.getStats(),
      invariants: {
        cleanConsumerRemoteHit: { status: inv1.task.status, hash: inv1.task.hash },
        implOnlyPreservesHit: { status: inv2.task.status, hash: inv2.task.hash, declDigest: inv2DeclDigest },
        publicSignatureInvalidates: { status: inv3.task.status, hash: inv3.task.hash, declDigest: inv3DeclDigest },
        dependentTypeErrorFails: { exitCode: inv4.exitCode, status: inv4.task.status, hash: inv4.task.hash },
        packageExportsInvalidates: { status: inv5.task.status, hash: inv5.task.hash },
      },
    };
  } finally {
    process.off('SIGINT', handleTerminationSignal);
    process.off('SIGTERM', handleTerminationSignal);
    restoreActiveMutations({ strict: false });
    if (recorder) {
      await recorder.close().catch(() => {});
    }
    if (consumer) {
      await consumer.close().catch(() => {});
    }
    if (remoteStore) {
      await remoteStore.close().catch(() => {});
    }
    rmSync(workDir, { recursive: true, force: true });

    const remainingDirtyTargets = getGitDiff(workspaceRoot, Object.values(MUTABLE_FILES));
    if (remainingDirtyTargets.length > 0) {
      throw new Error(`Working tree restoration failed for: ${remainingDirtyTargets.join(', ')}`);
    }
    if (workspaceCleanBefore) {
      const remainingDirtyAll = getGitDiff(workspaceRoot);
      if (remainingDirtyAll.length > 0) {
        throw new Error(`Working tree is not clean after verification: ${remainingDirtyAll.join(', ')}`);
      }
    }
  }
}

if (require.main === module) {
  verifyDeclarations()
    .then(report => {
      console.log(JSON.stringify(report, null, 2));
    })
    .catch(error => {
      console.error(error.message);
      process.exitCode = 1;
    });
}

module.exports = {
  MUTABLE_FILES,
  declarationDigest,
  mutateDependentTypeError,
  mutateImplementationOnly,
  mutatePackageExports,
  mutatePublicSignature,
  verifyDeclarations,
};
