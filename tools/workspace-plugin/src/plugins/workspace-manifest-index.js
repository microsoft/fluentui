// @ts-check
const fs = require('node:fs');
const path = require('node:path');

/**
 * @param {string} filePath
 * @returns {string}
 */
function toPosixPath(filePath) {
  return path.posix.normalize(filePath.split(path.sep).join('/'));
}

/**
 * @param {{ workspaces?: unknown }} rootPkg
 * @returns {string[]}
 */
function extractWorkspacePatterns(rootPkg) {
  if (Array.isArray(rootPkg.workspaces)) {
    return rootPkg.workspaces.filter(pattern => typeof pattern === 'string');
  }
  if (
    rootPkg.workspaces &&
    typeof rootPkg.workspaces === 'object' &&
    'packages' in rootPkg.workspaces &&
    Array.isArray(rootPkg.workspaces.packages)
  ) {
    return rootPkg.workspaces.packages.filter(pattern => typeof pattern === 'string');
  }
  return [];
}

/**
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
function compareCodeUnit(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Compile a single path-segment pattern supporting `*` and `?` wildcards.
 * Fails loudly on unsupported glob syntax (`{...}`, `[...]`, extglobs) so
 * workspace discovery never silently approximates a pattern.
 *
 * @param {string} segment
 * @returns {RegExp}
 */
function compileSegmentMatcher(segment) {
  if (/[{}[\]()]/.test(segment)) {
    throw new Error(`Unsupported glob syntax in workspace pattern segment: "${segment}"`);
  }
  const escaped = segment
    .replace(/[.+^$|\\]/g, '\\$&')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '[^/]');
  return new RegExp(`^${escaped}$`);
}

const SKIPPED_DIRS = new Set(['node_modules', '.git']);

/**
 * Resolve workspace directory patterns relative to `workspaceRoot` using bounded
 * `fs.readdirSync` traversal (avoiding experimental `fs.globSync` warnings on Node <22.17).
 *
 * @param {string} workspaceRoot
 * @param {string} pattern
 * @param {Set<string>} out
 */
function collectMatchingManifests(workspaceRoot, pattern, out) {
  const segments = pattern.split('/').filter(seg => seg.length > 0 && seg !== '.');

  /**
   * @param {string} absDir
   * @param {string} relDir
   * @param {number} idx
   */
  function walk(absDir, relDir, idx) {
    if (idx === segments.length) {
      const manifestAbs = path.join(absDir, 'package.json');
      const stat = fs.statSync(manifestAbs, { throwIfNoEntry: false });
      if (stat && stat.isFile()) {
        out.add(relDir ? `${relDir}/package.json` : 'package.json');
      }
      return;
    }

    const segment = segments[idx];

    if (segment === '**') {
      // Zero directories matched by `**`
      walk(absDir, relDir, idx + 1);
      let subEntries;
      try {
        subEntries = fs.readdirSync(absDir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of subEntries) {
        if (!entry.isDirectory() || SKIPPED_DIRS.has(entry.name)) {
          continue;
        }
        const nextRel = relDir ? `${relDir}/${entry.name}` : entry.name;
        walk(path.join(absDir, entry.name), nextRel, idx);
      }
      return;
    }

    if (!segment.includes('*') && !segment.includes('?')) {
      if (/[{}[\]()]/.test(segment)) {
        throw new Error(`Unsupported glob syntax in workspace pattern segment: "${segment}"`);
      }
      const nextAbs = path.join(absDir, segment);
      const stat = fs.statSync(nextAbs, { throwIfNoEntry: false });
      if (stat && stat.isDirectory()) {
        const nextRel = relDir ? `${relDir}/${segment}` : segment;
        walk(nextAbs, nextRel, idx + 1);
      }
      return;
    }

    const matcher = compileSegmentMatcher(segment);
    let entries;
    try {
      entries = fs.readdirSync(absDir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || SKIPPED_DIRS.has(entry.name)) {
        continue;
      }
      if (matcher.test(entry.name)) {
        const nextRel = relDir ? `${relDir}/${entry.name}` : entry.name;
        walk(path.join(absDir, entry.name), nextRel, idx + 1);
      }
    }
  }

  walk(workspaceRoot, '', 0);
}

/**
 * Returns a deterministic newline-delimited index of `<relativeDir>:<packageName>`
 * for all named workspace packages matched by the root `package.json#workspaces` field.
 *
 * Used as an Nx runtime input for `lint` so cache invalidation tracks workspace
 * membership (add, remove, move, rename) without adding workspace-wide `package.json`
 * fileset globs that cause Nx to mark unrelated projects affected.
 *
 * @param {string} [workspaceRoot]
 * @returns {string}
 */
function getWorkspaceManifestIndex(workspaceRoot = process.cwd()) {
  const rootManifestPath = path.join(workspaceRoot, 'package.json');
  if (!fs.existsSync(rootManifestPath)) {
    return '';
  }

  const rootPkg = JSON.parse(fs.readFileSync(rootManifestPath, 'utf8'));
  const rawPatterns = extractWorkspacePatterns(rootPkg);

  /** @type {string[]} */
  const included = [];
  /** @type {string[]} */
  const excluded = [];

  for (const rawPattern of rawPatterns) {
    const normalized = rawPattern.replace(/\/+$/, '');
    if (normalized.startsWith('!')) {
      excluded.push(normalized.slice(1).replace(/\/+$/, ''));
    } else {
      included.push(normalized);
    }
  }

  if (included.length === 0) {
    return '';
  }

  /** @type {Set<string>} */
  const excludedManifests = new Set();
  for (const pattern of excluded) {
    collectMatchingManifests(workspaceRoot, pattern, excludedManifests);
  }

  /** @type {Set<string>} */
  const includedManifests = new Set();
  for (const pattern of included) {
    collectMatchingManifests(workspaceRoot, pattern, includedManifests);
  }

  /** @type {string[]} */
  const entries = [];

  for (const relativeManifest of includedManifests) {
    const normalizedManifest = toPosixPath(relativeManifest);
    if (excludedManifests.has(normalizedManifest)) {
      continue;
    }
    const fullPath = path.join(workspaceRoot, normalizedManifest);
    const stat = fs.statSync(fullPath, { throwIfNoEntry: false });
    if (!stat || !stat.isFile()) {
      continue;
    }
    const pkg = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    if (typeof pkg.name === 'string' && pkg.name.length > 0) {
      const relativeDir = path.posix.dirname(normalizedManifest);
      entries.push(`${relativeDir}:${pkg.name}`);
    }
  }

  entries.sort(compareCodeUnit);
  return entries.join('\n');
}

module.exports = { getWorkspaceManifestIndex };

if (require.main === module) {
  const index = getWorkspaceManifestIndex(process.argv[2] || process.cwd());
  if (index) {
    process.stdout.write(`${index}\n`);
  }
}
