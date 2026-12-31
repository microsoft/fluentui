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

  const includedGlobs = included.map(pattern => (pattern ? `${pattern}/package.json` : 'package.json'));
  const excludedGlobs = excluded.map(pattern => (pattern ? `${pattern}/package.json` : 'package.json'));

  const excludedManifests = new Set(
    excludedGlobs.length > 0 ? fs.globSync(excludedGlobs, { cwd: workspaceRoot }).map(toPosixPath) : [],
  );
  const includedManifests = new Set(fs.globSync(includedGlobs, { cwd: workspaceRoot }).map(toPosixPath));

  /** @type {string[]} */
  const entries = [];

  for (const relativeManifest of includedManifests) {
    if (excludedManifests.has(relativeManifest)) {
      continue;
    }
    const fullPath = path.join(workspaceRoot, relativeManifest);
    const stat = fs.statSync(fullPath, { throwIfNoEntry: false });
    if (!stat || !stat.isFile()) {
      continue;
    }
    const pkg = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    if (typeof pkg.name === 'string' && pkg.name.length > 0) {
      const relativeDir = path.posix.dirname(relativeManifest);
      entries.push(`${relativeDir}:${pkg.name}`);
    }
  }

  entries.sort();
  return entries.join('\n');
}

module.exports = { getWorkspaceManifestIndex };

if (require.main === module) {
  const index = getWorkspaceManifestIndex(process.argv[2] || process.cwd());
  if (index) {
    process.stdout.write(`${index}\n`);
  }
}
