// @ts-check

/** @type {import('@fluentui/react-integration-tester').Config} */
const config = {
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

module.exports = config;
