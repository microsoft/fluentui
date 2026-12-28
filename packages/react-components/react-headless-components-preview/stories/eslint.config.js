// @ts-check

const fluentPlugin = require('@fluentui/eslint-plugin');

module.exports = [
  ...fluentPlugin.configs['flat/react'],
  {
    // Story helpers use the same dependencies as stories; this package declares none.
    files: ['src/**'],
    rules: {
      'import/no-extraneous-dependencies': 'off',
    },
  },
];
