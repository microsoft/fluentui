const { createHash, createPrivateKey, createPublicKey, sign, verify } = require('node:crypto');
const { constants } = require('node:fs');
const { open } = require('node:fs/promises');
const { gunzipSync, gzipSync } = require('node:zlib');

const MAX_BYTES = 64 * 1024 * 1024;
const HASH = /^[a-fA-F0-9]{16,128}$/;
const OUTPUTS = ['dist', 'lib', 'lib-commonjs', 'lib-amd', 'temp'];
const FORBIDDEN =
  /^(?:\.git.*|\.yarn.*|node_modules|\.husky|\.ssh|\.aws|\.env.*|\.npmrc|\.netrc|secrets?(?:[._-].*)?|credentials(?:\..*)?|id_rsa|.*\.(?:pem|key|p12|pfx))$/i;
const PILOT_ROOTS = {
  'react-button': 'packages/react-components/react-button/library',
  'react-utilities': 'packages/react-components/react-utilities',
};
// Only trusted configuration may declare outputs. In particular, an API report
// under etc/ makes a build ineligible; never silently drop a declared output.
const TASK_OUTPUTS = new Map();
for (const [project, root] of Object.entries(PILOT_ROOTS)) {
  TASK_OUTPUTS.set(`${project}:build-js`, [`${root}/lib`, `${root}/lib-commonjs`]);
  TASK_OUTPUTS.set(`${project}:build`, [`${root}/dist/index.d.ts`, `${root}/dist/index.d.cts`]);
}

function cacheKeys(hash) {
  if (typeof hash !== 'string' || !HASH.test(hash)) {
    throw new Error('Invalid task hash');
  }
  return { archive: `v1/cache/${hash}.tar.gz`, manifest: `v1/cache/${hash}.json` };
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
  if (response.status !== 200 || Number(response.headers.get('content-length')) > limit) {
    await response.body?.cancel();
    throw new Error('Invalid object response');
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

function signaturePayload({ version, hash, taskId, digest, size }) {
  cacheKeys(hash);
  if (version !== 1 || !TASK_OUTPUTS.has(taskId)) {
    throw new Error('Unapproved manifest');
  }
  return Buffer.from(JSON.stringify({ version, hash, taskId, digest, size }));
}

function createManifest(archive, { hash, taskId, privateKey }) {
  const key = privateKey?.type === 'private' ? privateKey : createPrivateKey(privateKey);
  if (key.asymmetricKeyType !== 'ed25519') {
    throw new Error('Expected an Ed25519 signing key');
  }
  const manifest = { version: 1, hash, taskId, digest: sha256(archive), size: archive.length };
  return { ...manifest, signature: sign(null, signaturePayload(manifest), key).toString('base64') };
}

function verifyManifest(manifest, archive, { hash, publicKey }) {
  const key = publicKey?.type === 'public' ? publicKey : createPublicKey(publicKey);
  if (
    key.asymmetricKeyType !== 'ed25519' ||
    manifest.hash !== hash ||
    typeof manifest.signature !== 'string' ||
    !verify(null, signaturePayload(manifest), key, Buffer.from(manifest.signature, 'base64'))
  ) {
    throw new Error('Invalid cache signature');
  }
  if (manifest.size !== archive.length || manifest.digest !== sha256(archive)) {
    throw new Error('Invalid cache digest');
  }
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

function validatePath(name, directory, outputs, packageJsonFiles) {
  const parts = name.split('/');
  if (
    name.length > 255 ||
    /[\\:\x00-\x1f\x7f]/.test(name) ||
    parts.some(part => !part || /[. ]$/.test(part) || FORBIDDEN.test(part))
  ) {
    throw new Error('Unsafe archive path');
  }
  if (parts.some(part => part.toLowerCase() === 'package.json')) {
    if (directory || !packageJsonFiles.includes(name)) {
      throw new Error('Disallowed package.json');
    }
    return;
  }
  // Nx includes the workspace-relative parent directories of its outputs.
  if (
    !outputs.some(output => {
      if (directory && output.startsWith(`${name}/`)) {
        return true;
      }
      const leaf = output.split('/').pop();
      return OUTPUTS.includes(leaf)
        ? (directory && name === output) || name.startsWith(`${output}/`)
        : !directory && name === output;
    })
  ) {
    throw new Error('Undeclared archive output');
  }
}

// Re-emit a deterministic ustar archive. No candidate metadata, permissions,
// extended headers, or terminal output reach Nx or the shared object store.
function encode(entries) {
  const blocks = [];
  for (const name of [...entries.keys()].sort()) {
    const { directory, data } = entries.get(name);
    const header = Buffer.alloc(BLOCK);
    const path = Buffer.from(name);
    if (path.length > 100) {
      const split = path.lastIndexOf(47, 155);
      if (split < 1 || path.length - split - 1 > 100) {
        throw new Error('Archive path too long');
      }
      path.copy(header, 345, 0, split);
      path.copy(header, 0, split + 1);
    } else {
      path.copy(header);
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
  return gzipSync(Buffer.concat([...blocks, ZERO, ZERO]));
}

function validateArchive(archive, { maxBytes = MAX_BYTES, outputs = OUTPUTS, packageJsonFiles = [] } = {}) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0 || archive.length > maxBytes) {
    throw new Error('Archive size limit exceeded');
  }
  const tar = gunzipSync(archive, { maxOutputLength: maxBytes });
  const entries = new Map();
  const paths = new Map();
  const parents = new Set();
  let hasOutput = false;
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
      validatePath(name, directory, outputs, packageJsonFiles);
      hasOutput ||= !directory;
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
    tar.length % BLOCK ||
    offset + 2 * BLOCK > tar.length ||
    tar.subarray(offset).some(Boolean)
  ) {
    throw new Error('Invalid end of tar archive');
  }
  if (!entries.has('code')) {
    throw new Error('Missing Nx exit code');
  }
  if (!hasOutput) {
    throw new Error('Missing task outputs');
  }
  const normalized = encode(entries);
  if (normalized.length > maxBytes) {
    throw new Error('Archive size limit exceeded');
  }
  return normalized;
}

module.exports = {
  MAX_BYTES,
  HASH,
  TASK_OUTPUTS,
  PILOT_ROOTS,
  cacheKeys,
  readBounded,
  readResponse,
  sha256,
  createManifest,
  verifyManifest,
  validateArchive,
};
