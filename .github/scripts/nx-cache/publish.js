const { readdir } = require('node:fs/promises');
const { join } = require('node:path');
const { parseTelemetry } = require('./metrics');
const {
  HASH,
  MAX_BYTES,
  TASK_OUTPUTS,
  cacheKeys,
  createManifest,
  readBounded,
  readResponse,
  sha256,
  validateArchive,
} = require('./validate');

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

async function publishCandidates({
  stagingDir,
  telemetryFile = join(stagingDir, 'tasks.jsonl'),
  privateKey,
  putObject,
  maxBytes = MAX_BYTES,
}) {
  const tasks = new Map();
  const telemetry = await readBounded(telemetryFile, 8 * 1024 * 1024);
  for (const { hash, status, taskId, project, target } of parseTelemetry(telemetry.toString('utf8'))) {
    if (typeof hash !== 'string' || !HASH.test(hash) || status !== 'success') {
      continue;
    }
    if (tasks.has(hash) && tasks.get(hash) !== taskId) {
      throw new Error('Ambiguous task hash');
    }
    if (taskId !== `${project}:${target}`) {
      throw new Error('Inconsistent task identity');
    }
    tasks.set(hash, taskId);
  }
  let published = 0;
  let skipped = 0;
  for (const file of await readdir(stagingDir)) {
    if (!file.endsWith('.tar.gz')) {
      continue;
    }
    const hash = file.slice(0, -7);
    const keys = cacheKeys(hash);
    const taskId = tasks.get(hash);
    const outputs = TASK_OUTPUTS.get(taskId);
    if (!outputs) {
      skipped++;
      continue;
    }
    const archive = validateArchive(await readBounded(join(stagingDir, file), maxBytes), { maxBytes, outputs });
    const manifest = createManifest(archive, { hash, taskId, privateKey });
    // Readers discover candidates through manifests. Publish that object last.
    await createOnly(putObject, keys.archive, archive);
    await createOnly(putObject, keys.manifest, Buffer.from(JSON.stringify(manifest)));
    published++;
  }
  return { published, skipped };
}

// The write gateway must verify GitHub OIDC issuer, audience, repository,
// workflow, master ref and protected environment, and enforce create-only PUTs.
async function publisher(baseUrl) {
  const url = new URL(baseUrl);
  if (url.protocol !== 'https:' || url.search || url.hash || url.username || url.password) {
    throw new Error('Expected an HTTPS object gateway');
  }
  const tokenUrl = new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);
  tokenUrl.searchParams.set('audience', url.origin);
  const token = await fetch(tokenUrl, {
    headers: { Authorization: `Bearer ${process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}` },
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
  const { value } = JSON.parse(await readResponse(token, 32768));
  if (!value) {
    throw new Error('Missing OIDC token');
  }
  return async (key, body, headers) => {
    const object = `${url.href.replace(/\/$/, '')}/${key}`;
    const options = { redirect: 'error', signal: AbortSignal.timeout(30000) };
    const auth = { Authorization: `Bearer ${value}` };
    const response = await fetch(object, { ...options, method: 'PUT', headers: { ...auth, ...headers }, body });
    await response.body?.cancel();
    const { status } = response;
    if (status === 409 || status === 412) {
      const current = await fetch(object, { ...options, headers: auth });
      return { status, existingDigest: sha256(await readResponse(current, body.length)) };
    }
    return { status };
  };
}

if (require.main === module) {
  async function main() {
    const putObject = await publisher(process.env.FLUENT_NX_CACHE_WRITE_URL);
    const result = await publishCandidates({
      stagingDir: process.argv[2],
      privateKey: process.env.FLUENT_NX_CACHE_PRIVATE_KEY,
      putObject,
    });
    console.log(JSON.stringify(result));
    if (!result.published) {
      throw new Error('No eligible candidates');
    }
  }
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { publishCandidates };
