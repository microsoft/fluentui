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
