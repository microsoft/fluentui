// @ts-check
/* eslint-disable */

const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const { resolveMaxWorkers } = require('../../../../scripts/jest/src/shared');

// Reading the SWC compilation config and remove the "exclude"
// for the test files to be compiled by SWC
const { exclude: _, ...swcJestConfig } = JSON.parse(readFileSync(join(__dirname, '.swcrc'), 'utf-8'));

// disable .swcrc look-up by SWC core because we're passing in swcJestConfig ourselves.
// If we do not disable this, SWC Core will read .swcrc and won't transform our test files due to "exclude"
if (swcJestConfig.swcrc === undefined) {
  swcJestConfig.swcrc = false;
}

// Uncomment if using global setup/teardown files being transformed via swc
// https://nx.dev/packages/jest/documents/overview#global-setup/teardown-with-nx-libraries
// jest needs EsModule Interop to find the default exported setup/teardown functions
// swcJestConfig.module.noInterop = false;

/**
 * @type {import('@jest/types').Config.InitialOptions}
 */
module.exports = {
  displayName: 'react-headless-components-preview',
  preset: '../../../../jest.preset.js',
  transform: {
    '^.+\\.tsx?$': ['@swc/jest', swcJestConfig],
  },
  coverageDirectory: './coverage',
  setupFilesAfterEnv: ['./config/tests.cjs'],
  // 127 test suites make this package a dominant single-package CI straggler at maxWorkers=1.
  // 2 workers keeps incremental worker overhead to at most +1 while sibling tasks run under
  // NX_PARALLEL (and uses 2 of the runner's 5 cores on macos-15-xlarge once it becomes the
  // sole tail straggler), cutting CI test wall time roughly in half. Override with
  // FLUENT_JEST_HEADLESS_MAX_WORKERS when tuning runner concurrency.
  maxWorkers: resolveMaxWorkers({
    defaultCi: 2,
    defaultLocal: '50%',
    envVar: 'FLUENT_JEST_HEADLESS_MAX_WORKERS',
  }),
};
