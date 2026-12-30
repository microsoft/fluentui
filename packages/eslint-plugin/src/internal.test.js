// @ts-check
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { ESLint } = require('eslint');
const { __internal } = require('./internal');

jest.mock('@nx/eslint-plugin', () => ({ rules: {} }));

describe('internal component style-hook configuration', () => {
  const root = path.resolve(__dirname, '../../..');
  const project = path.join(root, 'packages/react-components/react-menu/library');
  const ruleName = '@nx/workspace-style-hook-signature';

  it.each([root, project])('enables the rule when linting from %s', async cwd => {
    const config = __internal.overrides.react;
    const eslint = new ESLint({
      cwd,
      overrideConfigFile: true,
      overrideConfig: {
        ...config,
        plugins: {
          '@nx': {
            rules: { 'workspace-style-hook-signature': { create: () => ({}), meta: { schema: [] } } },
          },
        },
        rules: { [ruleName]: config.rules[ruleName] },
      },
    });
    const source = path.join(project, 'src/components/MenuItemRadio/useMenuItemRadioStyles.styles.ts');
    expect((await eslint.calculateConfigForFile(source)).rules[ruleName]).toEqual([2]);
    expect(
      (await eslint.calculateConfigForFile(source.replace('.styles.ts', '.test.ts')))?.rules?.[ruleName],
    ).toBeUndefined();
  });
});

describe('internal package import configuration', () => {
  const root = path.resolve(__dirname, '../../..');
  const project = path.join(root, 'packages/react-components/react-menu/library');
  const ruleName = '@nx/workspace-consistent-package-imports';

  it.each([root, project])('checks all source/test kinds from %s without React-only exclusions', async cwd => {
    const config = __internal.overrides.packageImports;
    const eslint = new ESLint({
      cwd,
      overrideConfigFile: true,
      overrideConfig: {
        ...config,
        plugins: {
          '@nx': {
            rules: { 'workspace-consistent-package-imports': { create: () => ({}), meta: { schema: [] } } },
          },
        },
      },
    });
    for (const suffix of ['.ts', '.tsx', '.js', '.jsx', '.test.ts', '.cy.tsx', '.stories.tsx']) {
      expect(
        (await eslint.calculateConfigForFile(path.join(project, `src/components/Menu/Menu${suffix}`))).rules[ruleName],
      ).toEqual([2]);
    }
    expect(
      (await eslint.calculateConfigForFile(path.join(project, 'src/testing/selectors.ts'))).rules[ruleName],
    ).toEqual([2]);
  });

  it('wires the actual shared configs and preserves the actual Babel fixture exclusion', () => {
    // Load native ESLint configuration outside Jest's TypeScript/dynamic-import sandbox.
    execFileSync(
      process.execPath,
      [
        '-e',
        `
          const assert = require('node:assert/strict');
          const path = require('node:path');
          const { ESLint } = require('eslint');
          const { __internal } = require('./packages/eslint-plugin/src/internal');
          for (const name of ['base', 'react', 'node']) {
            assert(require('./packages/eslint-plugin/src/configs/' + name).includes(__internal.overrides.packageImports));
          }
          (async () => {
            const cwd = path.resolve('packages/react-components/babel-preset-storybook-full-source');
            const eslint = new ESLint({ cwd });
            assert(await eslint.isPathIgnored(path.join(cwd, 'src/__fixtures__/storybook-stories-modifyImports/relative-import-to-barrel-declaration/code.js')));
            const config = await eslint.calculateConfigForFile(path.join(cwd, 'src/index.ts'));
            assert.deepEqual(config.rules['@nx/workspace-consistent-package-imports'], [2]);
          })().catch(error => { console.error(error); process.exitCode = 1; });
        `,
      ],
      { cwd: root, stdio: 'pipe' },
    );
  });

  it('omits the internal override when workspace registration is unavailable', () => {
    const exports = {};
    const mockedRequire = Object.assign(name => (name === '@nx/eslint-plugin' ? {} : require(name)), {
      resolve: () => {
        throw new Error('workspace plugin unavailable');
      },
    });
    vm.runInNewContext(fs.readFileSync(require.resolve('./internal'), 'utf8'), {
      require: mockedRequire,
      exports,
    });
    expect(exports.__internal.overrides.packageImports).toEqual({});
  });
});
