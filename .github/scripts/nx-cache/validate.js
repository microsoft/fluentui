'use strict';

const { createHash, createPrivateKey, createPublicKey, sign, verify } = require('node:crypto');
const { constants } = require('node:fs');
const { open } = require('node:fs/promises');
const { gunzipSync, gzipSync } = require('node:zlib');

const POLICY_VERSION = 2;
const MAX_BYTES = 64 * 1024 * 1024;
const HASH = /^[a-fA-F0-9]{16,128}$/;
const PLATFORM = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const SHA256_HEX = /^[a-f0-9]{64}$/;
const FORBIDDEN =
  /^(?:\.git.*|\.yarn.*|node_modules|\.husky|\.ssh|\.aws|\.env.*|\.npmrc|\.netrc|secrets?(?:[._-].*)?|credentials(?:\..*)?|id_rsa|.*\.(?:pem|key|p12|pfx))$/i;

let cachedPolicyManifest = null;

function isCleanRelativePath(value) {
  if (typeof value !== 'string' || !value || value.length > 255 || value.startsWith('/') || value.endsWith('/')) {
    return false;
  }
  if (/[\\:\x00-\x1f\x7f]/.test(value)) {
    return false;
  }
  const parts = value.split('/');
  return parts.every(part => part && part !== '.' && part !== '..' && !/[. ]$/.test(part));
}

function validatePolicyOutputRoot(outputPath) {
  if (!isCleanRelativePath(outputPath)) {
    throw new Error(`Invalid policy output path: ${outputPath}`);
  }
  const parts = outputPath.split('/');
  if (
    parts.some(
      part =>
        FORBIDDEN.test(part) ||
        part.toLowerCase() === 'package.json' ||
        part.toLowerCase() === 'etc' ||
        part.toLowerCase().endsWith('.api.md'),
    )
  ) {
    throw new Error(`Forbidden policy output path: ${outputPath}`);
  }
}

function validatePolicyManifestObject(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid policy manifest: expected object');
  }
  if (raw.policyVersion !== POLICY_VERSION) {
    throw new Error(`Unsupported policy manifest version: ${raw.policyVersion} (expected ${POLICY_VERSION})`);
  }
  if (!raw.tasks || typeof raw.tasks !== 'object' || Array.isArray(raw.tasks)) {
    throw new Error('Invalid policy manifest: missing tasks map');
  }

  const tasks = Object.create(null);
  const allowedOutputSet = new Set();

  for (const [taskId, entry] of Object.entries(raw.tasks)) {
    if (typeof taskId !== 'string' || !taskId.includes(':')) {
      throw new Error(`Invalid task ID in policy manifest: ${taskId}`);
    }
    if (taskId.endsWith(':build')) {
      throw new Error(`Forbidden build target in policy manifest: ${taskId}`);
    }
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error(`Invalid policy entry for ${taskId}`);
    }
    if (!isCleanRelativePath(entry.projectRoot)) {
      throw new Error(`Invalid projectRoot for ${taskId}`);
    }
    if (!Array.isArray(entry.outputs) || !Array.isArray(entry.requiredOutputs)) {
      throw new Error(`Invalid outputs/requiredOutputs for ${taskId}`);
    }

    if (entry.kind === 'files') {
      if (entry.outputs.length === 0 || entry.requiredOutputs.length === 0) {
        throw new Error(`Files policy for ${taskId} must declare outputs and requiredOutputs`);
      }
      const outputs = entry.outputs.map(output => {
        validatePolicyOutputRoot(output);
        allowedOutputSet.add(output);
        return output;
      });
      const outputSet = new Set(outputs);
      const requiredOutputs = entry.requiredOutputs.map(req => {
        if (!outputSet.has(req)) {
          throw new Error(`Required output "${req}" for ${taskId} is not listed in outputs`);
        }
        return req;
      });
      tasks[taskId] = Object.freeze({
        kind: 'files',
        projectRoot: entry.projectRoot,
        outputs: Object.freeze(outputs),
        requiredOutputs: Object.freeze(requiredOutputs),
      });
    } else if (entry.kind === 'success-only') {
      if (entry.outputs.length !== 0 || entry.requiredOutputs.length !== 0) {
        throw new Error(`Success-only policy for ${taskId} must declare empty outputs and requiredOutputs`);
      }
      tasks[taskId] = Object.freeze({
        kind: 'success-only',
        projectRoot: entry.projectRoot,
        outputs: Object.freeze([]),
        requiredOutputs: Object.freeze([]),
      });
    } else {
      throw new Error(`Unsupported policy kind "${entry.kind}" for ${taskId}`);
    }
  }

  const allowedOutputs = Object.freeze([...allowedOutputSet].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));

  return Object.freeze({
    policyVersion: POLICY_VERSION,
    tasks: Object.freeze(tasks),
    allowedOutputs,
  });
}

function loadPolicyManifest(rawManifest) {
  if (rawManifest !== undefined) {
    return validatePolicyManifestObject(rawManifest);
  }
  if (!cachedPolicyManifest) {
    cachedPolicyManifest = validatePolicyManifestObject(require('./policy-manifest.json'));
  }
  return cachedPolicyManifest;
}

function getTaskPolicy(taskId, manifest = loadPolicyManifest()) {
  if (typeof taskId !== 'string' || !taskId) {
    return null;
  }
  return Object.prototype.hasOwnProperty.call(manifest.tasks, taskId) ? manifest.tasks[taskId] : null;
}

function getAllowedCandidateOutputs(manifest = loadPolicyManifest()) {
  return manifest.allowedOutputs;
}

function validatePlatform(platform) {
  if (typeof platform !== 'string' || !PLATFORM.test(platform)) {
    throw new Error('Invalid cache platform');
  }
  return platform;
}

function parseKey(input, expectedType) {
  if (input && typeof input === 'object' && input.type === expectedType) {
    if (input.asymmetricKeyType !== 'ed25519') {
      throw new Error(`Expected an Ed25519 ${expectedType} key`);
    }
    return input;
  }
  if (typeof input !== 'string' || !input.trim()) {
    throw new Error(`Missing Ed25519 ${expectedType} key`);
  }

  const createFn = expectedType === 'public' ? createPublicKey : createPrivateKey;
  const derType = expectedType === 'public' ? 'spki' : 'pkcs8';
  const trimmed = input.trim();
  const normalizedPem = trimmed.includes('\\n') ? trimmed.replace(/\\n/g, '\n') : trimmed;

  let key;
  if (normalizedPem.includes('-----BEGIN ')) {
    key = createFn(normalizedPem);
  } else {
    const compact = trimmed.replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(compact) || compact.length % 4 !== 0) {
      throw new Error(`Invalid base64 Ed25519 ${expectedType} key`);
    }
    const decoded = Buffer.from(compact, 'base64');
    if (decoded.length === 0) {
      throw new Error(`Empty Ed25519 ${expectedType} key`);
    }
    const asText = decoded.toString('utf8');
    if (asText.includes('-----BEGIN ')) {
      key = createFn(asText);
    } else {
      key = createFn({ key: decoded, format: 'der', type: derType });
    }
  }

  if (key.asymmetricKeyType !== 'ed25519') {
    throw new Error(`Expected an Ed25519 ${expectedType} key`);
  }
  return key;
}

function parsePublicKey(input) {
  return parseKey(input, 'public');
}

function parsePrivateKey(input) {
  return parseKey(input, 'private');
}

function cacheKeys(hash, policyVersion = POLICY_VERSION) {
  if (typeof hash !== 'string' || !HASH.test(hash)) {
    throw new Error('Invalid task hash');
  }
  if (!Number.isSafeInteger(policyVersion) || policyVersion < 1) {
    throw new Error(`Invalid cache policy version: ${policyVersion}`);
  }
  // Version the upstream object-store prefix by policyVersion independently of
  // Nx's loopback wire route (/v1/cache/:hash) so policy upgrades never collide
  // with immutable create-only objects from earlier policy versions.
  return {
    archive: `v${policyVersion}/cache/${hash}.tar.gz`,
    manifest: `v${policyVersion}/cache/${hash}.json`,
  };
}

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

async function readBounded(file, limit) {
  const handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size > limit) {
      throw new Error('Invalid cache file or size');
    }
    return await handle.readFile();
  } finally {
    await handle.close();
  }
}

async function readResponse(response, limit) {
  const contentLength = response.headers.get('content-length');
  if (response.status !== 200 || (contentLength !== null && Number(contentLength) > limit)) {
    await response.body?.cancel();
    throw new Error('Invalid object response');
  }
  if (!response.body) {
    return Buffer.alloc(0);
  }
  let bytes = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    bytes += chunk.length;
    if (bytes > limit) {
      throw new Error('Object too large');
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function signingPayload(
  { policyVersion, platform, hash, taskId, kind, digest, size },
  manifest = loadPolicyManifest(),
) {
  cacheKeys(hash);
  validatePlatform(platform);
  if (policyVersion !== POLICY_VERSION) {
    throw new Error(`Unsupported cache policy version: ${policyVersion}`);
  }
  const policy = getTaskPolicy(taskId, manifest);
  if (!policy) {
    throw new Error(`Unapproved manifest task: ${taskId}`);
  }
  if (kind !== policy.kind) {
    throw new Error(`Manifest kind "${kind}" does not match policy kind "${policy.kind}" for ${taskId}`);
  }
  if (typeof digest !== 'string' || !SHA256_HEX.test(digest)) {
    throw new Error('Invalid manifest digest');
  }
  if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_BYTES) {
    throw new Error('Invalid manifest size');
  }
  return Buffer.from(
    JSON.stringify({
      policyVersion,
      platform,
      hash,
      taskId,
      kind,
      digest,
      size,
    }),
  );
}

function signManifest(
  archive,
  { hash, taskId, platform, privateKey, policyVersion = POLICY_VERSION, policyManifest = loadPolicyManifest() },
) {
  const key = parsePrivateKey(privateKey);
  validatePlatform(platform);
  if (policyVersion !== POLICY_VERSION) {
    throw new Error(`Unsupported cache policy version: ${policyVersion}`);
  }
  const policy = getTaskPolicy(taskId, policyManifest);
  if (!policy) {
    throw new Error(`Unapproved manifest task: ${taskId}`);
  }
  const manifest = {
    policyVersion,
    platform,
    hash,
    taskId,
    kind: policy.kind,
    digest: sha256(archive),
    size: archive.length,
  };
  const signature = sign(null, signingPayload(manifest, policyManifest), key).toString('base64');
  return { ...manifest, signature };
}

function verifyManifest(
  manifest,
  archive,
  { hash, platform, publicKey, policyVersion = POLICY_VERSION, policyManifest = loadPolicyManifest() },
) {
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    throw new Error('Invalid cache manifest');
  }
  const key = parsePublicKey(publicKey);
  validatePlatform(platform);
  if (policyVersion !== POLICY_VERSION) {
    throw new Error(`Unsupported cache policy version: ${policyVersion}`);
  }
  if (manifest.policyVersion !== policyVersion) {
    throw new Error(`Cache policy version mismatch: expected ${policyVersion}, got ${manifest.policyVersion}`);
  }
  if (manifest.platform !== platform) {
    throw new Error(`Cache platform mismatch: expected ${platform}, got ${manifest.platform}`);
  }
  if (manifest.hash !== hash) {
    throw new Error('Cache hash mismatch');
  }
  const policy = getTaskPolicy(manifest.taskId, policyManifest);
  if (!policy) {
    throw new Error(`Unapproved manifest task: ${manifest.taskId}`);
  }
  if (manifest.kind !== policy.kind) {
    throw new Error(`Manifest kind mismatch for ${manifest.taskId}`);
  }
  if (
    typeof manifest.signature !== 'string' ||
    !verify(null, signingPayload(manifest, policyManifest), key, Buffer.from(manifest.signature, 'base64'))
  ) {
    throw new Error('Invalid cache signature');
  }
  if (manifest.size !== archive.length || manifest.digest !== sha256(archive)) {
    throw new Error('Invalid cache digest');
  }
  return { policy, manifest };
}

const BLOCK = 512;
const ZERO = Buffer.alloc(BLOCK);
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

function field(bytes) {
  const end = bytes.indexOf(0);
  if (end !== -1 && bytes.subarray(end).some(byte => byte !== 0)) {
    throw new Error('Invalid tar padding');
  }
  return decoder.decode(end === -1 ? bytes : bytes.subarray(0, end));
}

function octal(bytes) {
  const value = bytes
    .toString('latin1')
    .replace(/[\0 ]+$/, '')
    .trimStart();
  if (!/^[0-7]+$/.test(value)) {
    throw new Error('Invalid tar number');
  }
  return parseInt(value, 8);
}

function checksum(header) {
  let sum = 0;
  for (let i = 0; i < BLOCK; i++) {
    sum += i >= 148 && i < 156 ? 32 : header[i];
  }
  return sum;
}

function validateOutputPath(name, directory, allowedOutputs) {
  const utf8Length = Buffer.byteLength(name, 'utf8');
  const parts = name.split('/');
  if (
    !name ||
    name.length > 255 ||
    utf8Length > 255 ||
    /[\\:\x00-\x1f\x7f]/.test(name) ||
    parts.some(part => !part || part === '.' || part === '..' || /[. ]$/.test(part) || FORBIDDEN.test(part))
  ) {
    throw new Error('Unsafe archive path');
  }
  if (parts.some(part => part.toLowerCase() === 'package.json')) {
    throw new Error('Disallowed package.json');
  }
  if (parts.some(part => part.toLowerCase() === 'etc') || name.toLowerCase().endsWith('.api.md')) {
    throw new Error('Disallowed etc or API report output');
  }

  // Nx includes workspace-relative ancestor directories for outputs.
  const permitted = allowedOutputs.some(output => {
    if (directory) {
      return output.startsWith(`${name}/`) || name === output || name.startsWith(`${output}/`);
    }
    return name.startsWith(`${output}/`);
  });

  if (!permitted) {
    throw new Error('Undeclared archive output');
  }
}

// Re-emit a deterministic ustar archive. No candidate metadata, permissions,
// extended headers, or terminal output reach Nx or the shared object store.
function encode(entries) {
  const blocks = [];
  for (const name of [...entries.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
    const { directory, data } = entries.get(name);
    const header = Buffer.alloc(BLOCK);
    const pathBuf = Buffer.from(name, 'utf8');
    if (pathBuf.length > 100) {
      const split = pathBuf.lastIndexOf(47, 155);
      if (split < 1 || pathBuf.length - split - 1 > 100) {
        throw new Error('Archive path too long');
      }
      pathBuf.copy(header, 345, 0, split);
      pathBuf.copy(header, 0, split + 1);
    } else {
      pathBuf.copy(header);
    }
    header.write(directory ? '0000755' : '0000644', 100);
    header.write('0000000', 108);
    header.write('0000000', 116);
    header.write(data.length.toString(8).padStart(11, '0'), 124);
    header.write('00000000000', 136);
    header[156] = directory ? 53 : 48;
    header.write('ustar\0', 257);
    header.write('00', 263);
    header.write(checksum(header).toString(8).padStart(6, '0') + '\0 ', 148);
    blocks.push(header, data, ZERO.subarray(0, (BLOCK - (data.length % BLOCK)) % BLOCK));
  }
  const gzipped = gzipSync(Buffer.concat([...blocks, ZERO, ZERO]));
  // RFC 1952 OS byte (header offset 9) = 255 (unknown) for OS-independent byte determinism.
  if (gzipped.length >= 10) {
    gzipped[9] = 0xff;
  }
  return gzipped;
}

function resolveValidationMode(options) {
  if (!options || typeof options !== 'object') {
    throw new Error('Archive validation requires an explicit policy or candidate mode');
  }
  const maxBytes = options.maxBytes ?? MAX_BYTES;
  if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0 || maxBytes > MAX_BYTES) {
    throw new Error('Invalid maxBytes limit');
  }

  if (options.policy) {
    const { policy } = options;
    if (policy.kind === 'success-only') {
      return { mode: 'success-only', allowedOutputs: [], requiredOutputs: [], maxBytes };
    }
    if (policy.kind === 'files') {
      if (!Array.isArray(policy.outputs) || policy.outputs.length === 0) {
        throw new Error('Files policy must specify non-empty outputs');
      }
      if (!Array.isArray(policy.requiredOutputs) || policy.requiredOutputs.length === 0) {
        throw new Error('Files policy must specify non-empty requiredOutputs');
      }
      for (const output of policy.outputs) {
        validatePolicyOutputRoot(output);
      }
      const outputSet = new Set(policy.outputs);
      for (const req of policy.requiredOutputs) {
        if (!outputSet.has(req)) {
          throw new Error(`Required output "${req}" is not in policy.outputs`);
        }
      }
      return {
        mode: 'files',
        allowedOutputs: policy.outputs,
        requiredOutputs: policy.requiredOutputs,
        maxBytes,
      };
    }
    throw new Error(`Unsupported policy kind: ${policy.kind}`);
  }

  if (options.kind === 'unclassified-candidate') {
    const allowedRoots = options.allowedRoots ?? getAllowedCandidateOutputs();
    if (!Array.isArray(allowedRoots) || allowedRoots.length === 0) {
      throw new Error('Unclassified candidate validation requires non-empty allowedRoots');
    }
    for (const root of allowedRoots) {
      validatePolicyOutputRoot(root);
    }
    return {
      mode: 'unclassified-candidate',
      allowedOutputs: allowedRoots,
      requiredOutputs: [],
      maxBytes,
    };
  }

  throw new Error('Archive validation requires either { policy } or { kind: "unclassified-candidate" }');
}

function validateAndNormalizeArchive(gzBuffer, options) {
  const { mode, allowedOutputs, requiredOutputs, maxBytes } = resolveValidationMode(options);
  const input = Buffer.isBuffer(gzBuffer) ? gzBuffer : Buffer.from(gzBuffer);
  if (input.length > maxBytes) {
    throw new Error('Archive size limit exceeded');
  }

  const tar = gunzipSync(input, { maxOutputLength: maxBytes });
  const entries = new Map();
  const paths = new Map();
  const parents = new Set();
  const satisfiedRequired = new Set();
  let extraEntryCount = 0;
  let outputFileCount = 0;
  let offset = 0;
  let longName;

  while (offset + BLOCK <= tar.length) {
    const header = tar.subarray(offset, offset + BLOCK);
    if (header.equals(ZERO)) {
      break;
    }
    if (checksum(header) !== octal(header.subarray(148, 156))) {
      throw new Error('Invalid tar checksum');
    }
    const size = octal(header.subarray(124, 136));
    offset += BLOCK;
    const data = tar.subarray(offset, offset + size);
    offset += Math.ceil(size / BLOCK) * BLOCK;
    if (data.length !== size || offset > tar.length) {
      throw new Error('Truncated tar entry');
    }
    const type = header[156];
    const fileName = field(header.subarray(0, 100));
    // Rust tar::Builder uses GNU LongLink records for paths over 100 bytes.
    if (type === 76 && fileName === '././@LongLink' && longName === undefined && size <= 256) {
      longName = field(data);
      continue;
    }
    const directory = type === 53;
    if (directory ? size !== 0 : type !== 0 && type !== 48) {
      throw new Error('Unsupported tar entry type');
    }
    const ustar = header.toString('latin1', 257, 263) === 'ustar\0';
    const prefix = ustar && field(header.subarray(345, 500));
    let name = longName ?? (prefix ? `${prefix}/${fileName}` : fileName);
    longName = undefined;
    if (directory) {
      name = name.replace(/\/$/, '');
    }
    const canonical = name.normalize('NFC').toLowerCase();
    if (paths.has(canonical) || (!directory && parents.has(canonical))) {
      throw new Error('Duplicate archive entry');
    }

    if (name === 'code' || name === 'terminalOutput') {
      if (directory || (name === 'code' && (size !== 4 || data.readUInt32BE() !== 0))) {
        throw new Error('Invalid Nx exit code or terminal output');
      }
    } else {
      if (mode === 'success-only') {
        throw new Error(`Unexpected archive entry for success-only task: ${name}`);
      }
      validateOutputPath(name, directory, allowedOutputs);
      extraEntryCount++;
      if (!directory) {
        outputFileCount++;
        for (const req of requiredOutputs) {
          if (name.startsWith(`${req}/`)) {
            satisfiedRequired.add(req);
          }
        }
      }
      for (let slash = canonical.indexOf('/'); slash !== -1; slash = canonical.indexOf('/', slash + 1)) {
        const parent = canonical.slice(0, slash);
        if (paths.get(parent) === false) {
          throw new Error('Archive file used as a directory');
        }
        parents.add(parent);
      }
    }
    paths.set(canonical, directory);
    entries.set(name, { directory, data: name === 'terminalOutput' ? Buffer.alloc(0) : data });
  }

  if (
    longName !== undefined ||
    tar.length % BLOCK !== 0 ||
    offset + 2 * BLOCK > tar.length ||
    tar.subarray(offset).some(Boolean)
  ) {
    throw new Error('Invalid end of tar archive');
  }
  if (!entries.has('code')) {
    throw new Error('Missing Nx exit code');
  }
  if (!entries.has('terminalOutput')) {
    throw new Error('Missing Nx terminalOutput');
  }

  let archiveKind;
  if (mode === 'success-only') {
    if (entries.size !== 2) {
      throw new Error('Unexpected archive entry for success-only task');
    }
    archiveKind = 'success-only';
  } else if (mode === 'files') {
    if (outputFileCount === 0) {
      throw new Error('Missing task outputs');
    }
    for (const req of requiredOutputs) {
      if (!satisfiedRequired.has(req)) {
        throw new Error(`Missing required output directory: ${req}`);
      }
    }
    archiveKind = 'files';
  } else {
    // unclassified-candidate
    if (extraEntryCount === 0) {
      archiveKind = 'success-only';
    } else if (outputFileCount > 0) {
      archiveKind = 'files';
    } else {
      throw new Error('Archive contains directories without output files');
    }
  }

  const normalizedBuffer = encode(entries);
  if (normalizedBuffer.length > maxBytes) {
    throw new Error('Archive size limit exceeded');
  }

  return {
    normalizedBuffer,
    sha256: sha256(normalizedBuffer),
    byteLength: normalizedBuffer.length,
    archiveKind,
  };
}

module.exports = {
  POLICY_VERSION,
  MAX_BYTES,
  HASH,
  PLATFORM,
  loadPolicyManifest,
  getTaskPolicy,
  getAllowedCandidateOutputs,
  validatePlatform,
  parsePublicKey,
  parsePrivateKey,
  cacheKeys,
  readBounded,
  readResponse,
  sha256,
  signingPayload,
  signManifest,
  createManifest: signManifest,
  verifyManifest,
  validateAndNormalizeArchive,
};
