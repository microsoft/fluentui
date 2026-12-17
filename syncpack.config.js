// @ts-check

const fs = require('node:fs');
const { workspaces } = require('./package.json');

// Expand Yarn's negated workspace patterns separately (native globbing doesn't apply them as exclusions)
const excludedPackageJsons = new Set(
  workspaces
    .filter(pattern => pattern.startsWith('!'))
    .flatMap(pattern => Array.from(fs.globSync(`${pattern.slice(1)}/package.json`, { cwd: __dirname }))),
);
// Check the root and all included packages, deduplicating overlapping patterns and removing exclusions.
const packageJsons = [
  ...new Set([
    'package.json',
    ...workspaces
      .filter(pattern => !pattern.startsWith('!'))
      .flatMap(pattern => Array.from(fs.globSync(`${pattern}/package.json`, { cwd: __dirname }))),
  ]),
].filter(file => !excludedPackageJsons.has(file));
// Use actual package names rather than @fluentui/*, which also includes packages from outside this repo.
const internalPackageNames = packageJsons.map(file => JSON.parse(fs.readFileSync(`${__dirname}/${file}`, 'utf8')).name);

/** @typedef {NonNullable<import('syncpack').RcFile['versionGroups']>[number]} VersionGroup */

/** @type {import("syncpack").RcFile} */
const config = {
  dependencyTypes: ['prod', 'dev', 'peer'],
  source: packageJsons.map(file => file.replaceAll('\\', '/')),
  semverGroups: [
    {
      packages: ['**'],
      dependencies: internalPackageNames,
      isIgnored: true,
    },
  ],
  versionGroups: [
    {
      // TODO: verify this is intentional
      label: 'Pin prerelease dependencies exposed by the suite',
      packages: ['@fluentui/react-components'],
      dependencies: ['@fluentui/react-alert', '@fluentui/react-infobutton', '@fluentui/react-virtualizer'],
      pinVersion: 'workspace:*',
    },
    {
      // TODO: verify this is intentional
      label: 'Pin the token version re-exported by react-theme',
      packages: ['@fluentui/react-theme'],
      dependencies: ['@fluentui/tokens'],
      pinVersion: 'workspace:*',
    },
    {
      // TODO: verify this is intentional
      label: 'Pin the global context peer',
      packages: ['@fluentui/babel-preset-global-context'],
      dependencies: ['@fluentui/global-context'],
      pinVersion: 'workspace:*',
    },
    {
      label: 'Use workspace ranges for repository packages',
      packages: ['**'],
      dependencies: internalPackageNames,
      pinVersion: 'workspace:^',
    },
    {
      // Peers were previously excluded entirely. Enforce internal workspace ranges above,
      // but keep external peer ranges excluded from version consistency checks.
      dependencyTypes: ['peer'],
      packages: ['**'],
      dependencies: ['**'],
      isIgnored: true,
    },
    {
      dependencyTypes: ['dev'],
      packages: ['@fluentui/**'],
      dependencies: ['@fluentui/**'],
      isIgnored: true,
    },
    {
      packages: ['@fluentui/fluentui-repo'],
      dependencies: [
        '@babel/core',
        '@babel/generator',
        '@babel/traverse',
        '@ctrl/tinycolor',
        '@fluentui/react-icons-northstar',
        '@fluentui/react-northstar',
        '@microsoft/fast-element',
        '@rnx-kit/eslint-plugin',
        '@swc/helpers',
        '@types/ejs',
        '@types/turndown',
        '@types/yargs',
        'typescript-eslint',
        '@microsoft/load-themed-styles',
        'babel-loader',
        'babel-plugin-react-compiler',
        'chalk',
        'ejs',
        'embla-carousel',
        'embla-carousel-autoplay',
        'embla-carousel-fade',
        'enquirer',
        'eslint-config-prettier',
        'eslint-import-resolver-typescript',
        'eslint-plugin-compat',
        'eslint-plugin-import',
        'eslint-plugin-jest',
        'eslint-plugin-jsx-a11y',
        'eslint-plugin-react',
        'eslint-plugin-react-hooks',
        'eslint-plugin-jsdoc',
        'fs-extra',
        'glob',
        'jju',
        'loader-utils',
        'monaco-editor',
        'playwright',
        'prettier',
        'react-is',
        'tslib',
        'turndown',
        'turndown-plugin-gfm',
        'webpack',
        'webpack-bundle-analyzer',
        'yargs',
        'dedent',
        'd3-array',
        'd3-axis',
        'd3-format',
        'd3-hierarchy',
        'd3-sankey',
        'd3-scale',
        'd3-selection',
        'd3-shape',
        'd3-time-format',
        'd3-time',
        '@types/d3-array',
        '@types/d3-axis',
        '@types/d3-format',
        '@types/d3-hierarchy',
        '@types/d3-sankey',
        '@types/d3-scale',
        '@types/d3-selection',
        '@types/d3-shape',
        '@types/d3-time-format',
        '@types/d3-time',
      ],
    },
    {
      packages: ['@fluentui/react-conformance', '@fluentui/react-conformance-griffel'],
      dependencies: [
        'chalk',
        // TODO: remove once modern yarn is used as v1 contains a bug that forces linking @types/react v17 within react-conformance node_modules which causes build issues
        '@types/react',
      ],
    },
    {
      packages: ['@fluentui/test-utilities'],
      dependencies: [
        // test utilities uses enzyme and thus needs to be forcer to use react types v17
        '@types/react',
      ],
    },
    {
      packages: [
        // hybrid package use for v0 and react-button test in v9
        '@fluentui/a11y-testing',
        // v8 - TODO make this package private, then bump to r18
        '@fluentui/codemods',
      ],
      dependencies: [
        'react',
        'react-dom',
        'react-frame-component',
        '@types/react-frame-component',
        '@testing-library/dom',
        '@testing-library/react',
        '@types/react',
        '@types/react-dom',
        '@types/react-is',
        '@types/react-transition-group',
      ],
    },

    // Due to mismatches between `source` in this file and package.json `workspaces`, some versions
    // got out of sync. Ignore those specific issues for now.
    {
      packages: ['@fluentui/codemods'],
      dependencies: ['@types/yargs', 'glob', 'yargs'],
    },
    {
      packages: ['@fluentui/react-integration-tester'],
      dependencies: ['@swc/helpers'],
    },
    {
      packages: ['@fluentui/react-compiler-analyzer'],
      dependencies: ['@babel/core'],
    },
    {
      packages: ['@fluentui/react-motion-components-preview-stories'],
      dependencies: ['react'],
    },
    {
      // icons version is inconsistent between these packages and the rest of the repo
      packages: ['@fluentui/react-alert', '@fluentui/react-infobutton'],
      dependencies: ['@fluentui/react-icons'],
      isIgnored: true,
    },
  ],
};

module.exports = config;
