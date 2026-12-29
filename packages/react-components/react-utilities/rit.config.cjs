// @ts-check

// The package ships as `type: module`, so its jest config uses `.cjs` (RIT looks for `jest.config.js` by default).
/** @type {import('@fluentui/react-integration-tester').Config} */
module.exports = {
  react: {
    17: {
      runConfig: {
        test: { configPath: 'jest.config.cjs' },
      },
    },
    18: {
      runConfig: {
        test: { configPath: 'jest.config.cjs' },
      },
    },
  },
};
