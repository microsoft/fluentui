// @ts-check

const fluentPlugin = require('@fluentui/eslint-plugin');

module.exports = [
  ...fluentPlugin.configs['flat/react'],
  {
    files: ['**/src/**/*.{ts,tsx}'],
    ignores: ['**/*.{test,cy,stories}.{ts,tsx}'],
    rules: {
      '@nx/workspace-prefer-direct-reexport': 'error',
    },
  },
];
