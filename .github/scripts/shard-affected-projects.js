// @ts-check

const { readFileSync } = require('node:fs');

/**
 * Parse a comma-separated CLI value into a trimmed, non-empty list.
 *
 * @param {string | undefined} raw
 * @returns {string[]}
 */
function parseCsv(raw) {
  if (!raw) {
    return [];
  }
  return raw
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);
}

/**
 * Parse `--co-locate` pairs of the form `follower:anchor`.
 *
 * @param {string | undefined} raw
 * @returns {Array<{ follower: string; anchor: string }>}
 */
function parseCoLocate(raw) {
  return parseCsv(raw).map(entry => {
    const parts = entry.split(':');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      throw new Error(`Invalid --co-locate entry "${entry}". Expected "follower:anchor".`);
    }
    return { follower: parts[0], anchor: parts[1] };
  });
}

/**
 * Deterministically partition project names into `total` disjoint shards.
 *
 * Optional `solo` projects (up to `total - 1` when other projects exist) each
 * receive a dedicated shard (`0..dedicatedCount-1`) so an extreme outlier does
 * not share a shard with additional packages. Remaining projects are assigned
 * heavy-first in snake order (`0..N-1`, `N-1..0`, ...) so secondary heavy
 * packages land on the lightest heavy shards rather than wrapping onto shard 0.
 * Optional `coLocate` pairs (`follower:anchor`) keep a follower on the same
 * shard as its anchor whenever both are present.
 *
 * @param {string[]} projects
 * @param {{
 *   shard: number;
 *   total: number;
 *   exclude?: string[];
 *   includeOnly?: string[];
 *   heavy?: string[];
 *   solo?: string[];
 *   coLocate?: Array<{ follower: string; anchor: string }>;
 * }} options
 * @returns {string[]}
 */
function selectShardProjects(projects, options) {
  const { shard, total, exclude = [], includeOnly = [], heavy = [], solo = [], coLocate = [] } = options;

  if (!Number.isInteger(total) || total < 1) {
    throw new Error(`Invalid --total value: ${total}`);
  }
  if (!Number.isInteger(shard) || shard < 0 || shard >= total) {
    throw new Error(`Invalid --shard value: ${shard} (expected 0..${total - 1})`);
  }

  const excludeSet = new Set(exclude);
  const includeOnlySet = includeOnly.length > 0 ? new Set(includeOnly) : null;

  const unique = Array.from(
    new Set(
      projects.map(p => p.trim()).filter(p => p && !excludeSet.has(p) && (!includeOnlySet || includeOnlySet.has(p))),
    ),
  ).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  const uniqueSet = new Set(unique);

  /** @type {Map<string, string[]>} anchor -> followers */
  const followersByAnchor = new Map();
  /** @type {Set<string>} */
  const activeFollowers = new Set();

  for (const { follower, anchor } of coLocate) {
    if (follower === anchor || !uniqueSet.has(follower) || !uniqueSet.has(anchor) || activeFollowers.has(follower)) {
      continue;
    }
    // Avoid chains/cycles: only attach to an anchor that is not itself a follower.
    if (activeFollowers.has(anchor)) {
      continue;
    }
    activeFollowers.add(follower);
    const list = followersByAnchor.get(anchor) ?? [];
    list.push(follower);
    followersByAnchor.set(anchor, list);
  }

  const independent = unique.filter(p => !activeFollowers.has(p));
  const activeSolos = Array.from(new Set(solo)).filter(p => uniqueSet.has(p) && !activeFollowers.has(p));
  const activeSoloSet = new Set(activeSolos);
  const nonSoloIndependent = independent.filter(p => !activeSoloSet.has(p));

  const dedicatedCount =
    total > 1
      ? nonSoloIndependent.length > 0
        ? Math.min(activeSolos.length, total - 1)
        : Math.min(activeSolos.length, total)
      : 0;

  if (shard < dedicatedCount) {
    const project = activeSolos[shard];
    const attached = followersByAnchor.get(project);
    return attached ? [project, ...attached] : [project];
  }

  const overflowSolos = activeSolos.slice(dedicatedCount);
  const overflowSoloSet = new Set(overflowSolos);
  const uniqueHeavy = Array.from(new Set(heavy));
  const heavySet = new Set(uniqueHeavy);
  const ordered = [
    ...overflowSolos,
    ...uniqueHeavy.filter(
      p => uniqueSet.has(p) && !activeFollowers.has(p) && !activeSoloSet.has(p) && !overflowSoloSet.has(p),
    ),
    ...nonSoloIndependent.filter(p => !heavySet.has(p)),
  ];

  const remainingTotal = total - dedicatedCount;
  const remainingShard = shard - dedicatedCount;

  /** @type {string[]} */
  const selected = [];
  for (let idx = 0; idx < ordered.length; idx++) {
    const pass = Math.floor(idx / remainingTotal);
    const pos = idx % remainingTotal;
    const targetShard = pass % 2 === 0 ? pos : remainingTotal - 1 - pos;
    if (targetShard !== remainingShard) {
      continue;
    }
    const project = ordered[idx];
    selected.push(project);
    const attached = followersByAnchor.get(project);
    if (attached) {
      selected.push(...attached);
    }
  }

  return selected;
}

/**
 * Parse CLI arguments.
 *
 * @param {string[]} argv
 */
function parseArgs(argv) {
  /** @type {{
   *   shard?: number;
   *   total?: number;
   *   exclude: string[];
   *   includeOnly: string[];
   *   heavy: string[];
   *   solo: string[];
   *   coLocate: Array<{ follower: string; anchor: string }>;
   * }} */
  const parsed = {
    exclude: [],
    includeOnly: [],
    heavy: [],
    solo: [],
    coLocate: [],
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--shard' && argv[i + 1] !== undefined) {
      parsed.shard = Number(argv[++i]);
    } else if (arg === '--total' && argv[i + 1] !== undefined) {
      parsed.total = Number(argv[++i]);
    } else if (arg === '--exclude' && argv[i + 1] !== undefined) {
      parsed.exclude.push(...parseCsv(argv[++i]));
    } else if (arg === '--include-only' && argv[i + 1] !== undefined) {
      parsed.includeOnly.push(...parseCsv(argv[++i]));
    } else if (arg === '--heavy' && argv[i + 1] !== undefined) {
      parsed.heavy.push(...parseCsv(argv[++i]));
    } else if (arg === '--solo' && argv[i + 1] !== undefined) {
      parsed.solo.push(...parseCsv(argv[++i]));
    } else if (arg === '--co-locate' && argv[i + 1] !== undefined) {
      parsed.coLocate.push(...parseCoLocate(argv[++i]));
    } else {
      throw new Error(`Unknown or incomplete argument: ${arg}`);
    }
  }

  if (parsed.shard === undefined || parsed.total === undefined) {
    throw new Error(
      'Usage: node shard-affected-projects.js --shard <0..N-1> --total <N> [--exclude <csv>] [--include-only <csv>] [--heavy <csv>] [--solo <csv>] [--co-locate <follower:anchor,...>]',
    );
  }

  /** @type {{
   *   shard: number;
   *   total: number;
   *   exclude: string[];
   *   includeOnly: string[];
   *   heavy: string[];
   *   solo: string[];
   *   coLocate: Array<{ follower: string; anchor: string }>;
   * }} */
  const result = parsed;
  return result;
}

if (require.main === module) {
  try {
    const args = parseArgs(process.argv.slice(2));
    const stdin = readFileSync(0, 'utf8');
    const projects = stdin.split(/\r?\n/);
    const selected = selectShardProjects(projects, args);
    process.stdout.write(selected.join(','));
  } catch (err) {
    console.error(`❌ ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}

module.exports = {
  parseArgs,
  selectShardProjects,
};
