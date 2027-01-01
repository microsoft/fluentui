/**
 *  **Local Machine:**
 *
 * jest is resource greedy. on local machine it will spawn workers into all your CPU threads which will provide additional heat up of your machine and everything else will be blocked.
 * Based on tests on local machine, 50% of CPU threads is the best value for local development ( also the fastest).
 *
 *  **CI:**
 *
 * based on testing spawning only 50% of available workers is fastest on both Local Machine and CI env atm ( 8 Core machine, 16GB RAM)
 */

// - for macos large runner on GHA we need to set it to 2 {@link file://./../../../.github/workflows/pr.yml#77}
// - for ADO runners it's 50%
// - temporary adding FLUENT_JEST_WORKER var in order to make it pass on both GHA and ADO
const workersConfig = { maxWorkers: process.env.FLUENT_JEST_WORKER || '50%' };

exports.workersConfig = workersConfig;

/**
 * Parses a Jest `maxWorkers` env var value (`"2"` -> `2`, `"50%"` -> `"50%"`).
 * Returns `undefined` when unset or invalid so callers safely fall back to defaults.
 *
 * @param {string | undefined} raw
 * @returns {number | string | undefined}
 */
function parseMaxWorkersValue(raw) {
  if (!raw) {
    return undefined;
  }
  const trimmed = raw.trim();
  if (/^[1-9]\d*$/.test(trimmed)) {
    return Number.parseInt(trimmed, 10);
  }
  if (/^(?:[1-9]\d?|100)%$/.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

/**
 * Resolves Jest `maxWorkers` for v9 packages without colliding with v8's `FLUENT_JEST_WORKER`.
 *
 * Precedence:
 * 1. Package-specific `envVar` (e.g. `FLUENT_JEST_HEADLESS_MAX_WORKERS`)
 * 2. `FLUENT_JEST_V9_MAX_WORKERS`
 * 3. `defaultCi` in CI environments, or `defaultLocal` locally
 *
 * @param {{
 *   defaultCi?: number | string;
 *   defaultLocal?: number | string;
 *   envVar?: string;
 *   env?: NodeJS.ProcessEnv;
 * }} [options]
 * @returns {number | string}
 */
function resolveMaxWorkers(options = {}) {
  const { defaultCi = 1, defaultLocal = '50%', envVar, env = process.env } = options;

  if (envVar) {
    const scoped = parseMaxWorkersValue(env[envVar]);
    if (scoped !== undefined) {
      return scoped;
    }
  }

  const globalV9 = parseMaxWorkersValue(env.FLUENT_JEST_V9_MAX_WORKERS);
  if (globalV9 !== undefined) {
    return globalV9;
  }

  return isCI(env) ? defaultCi : defaultLocal;
}

exports.parseMaxWorkersValue = parseMaxWorkersValue;
exports.resolveMaxWorkers = resolveMaxWorkers;

/**
 * Returns true when Jest CLI argv enables watch mode, including equals-form flags
 * like `--watch=true` and `--watchAll=true`.
 *
 * @param {string[]} [argv]
 * @returns {boolean}
 */
function isWatchModeArgv(argv = process.argv) {
  return argv.some(arg => {
    if (arg === '--watch' || arg === '--watchAll') {
      return true;
    }
    if (arg.startsWith('--watch=') || arg.startsWith('--watchAll=')) {
      const value = arg.slice(arg.indexOf('=') + 1).toLowerCase();
      return value !== 'false' && value !== '0';
    }
    return false;
  });
}
/**
 * Determines whether the CI-only host-realm conformance cache should be enabled.
 *
 * Enabled by default in CI environments on immutable checkouts; disabled locally
 * and always disabled in Jest watch mode or when `FLUENT_JEST_CONFORMANCE_CACHE=0`.
 *
 * @param {NodeJS.ProcessEnv} [env]
 * @param {string[]} [argv]
 * @returns {boolean}
 */
function shouldUseConformanceCache(env = process.env, argv = process.argv) {
  if (env.FLUENT_JEST_CONFORMANCE_CACHE === '0' || env.FLUENT_JEST_CONFORMANCE_CACHE === 'false') {
    return false;
  }

  if (isWatchModeArgv(argv)) {
    return false;
  }

  if (env.FLUENT_JEST_CONFORMANCE_CACHE === '1' || env.FLUENT_JEST_CONFORMANCE_CACHE === 'true') {
    return true;
  }

  return isCI(env);
}

exports.isWatchModeArgv = isWatchModeArgv;
exports.shouldUseConformanceCache = shouldUseConformanceCache;
exports.isCI = isCI;

/**
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {boolean}
 */
function isCI(env = process.env) {
  return Boolean(
    (env.CI && env.CI !== 'false') ||
      (env.TF_BUILD && env.TF_BUILD.toLowerCase() === 'true') ||
      env.GITHUB_ACTIONS === 'true',
  );
}
