import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { RuleTester } from '@typescript-eslint/rule-tester';
import type { Linter } from 'eslint';
import { resetWorkspaceContext } from 'nx/src/utils/workspace-context';
import {
  createRule,
  createWorkspaceResolver,
  getWorkspaceResolver,
  resetWorkspaceResolver,
  RULE_NAME,
} from './consistent-package-imports';

const espree: Linter.Parser = require('espree');

function write(root: string, path: string, content: unknown) {
  const filename = join(root, path);
  mkdirSync(dirname(filename), { recursive: true });
  writeFileSync(filename, typeof content === 'string' ? content : JSON.stringify(content));
}

function addProject(root: string, directory: string, name: string, projectName = name) {
  write(root, `${directory}/project.json`, {
    name: projectName,
    sourceRoot: `${directory}/src`,
    targets: {
      build: {
        outputs: ['{projectRoot}/dist', '{projectRoot}/generated/api.d.ts'],
        options: { outputPath: '{projectRoot}/dist', assets: [{ output: 'src' }] },
      },
    },
  });
  write(root, `${directory}/package.json`, { name });
}

function createWorkspace() {
  const fixtures = join(__dirname, '__fixtures__');
  mkdirSync(fixtures, { recursive: true });
  const root = realpathSync(mkdtempSync(join(fixtures, 'consistent-package-imports-')));
  write(root, 'package.json', {
    name: '@workspace/root',
    private: true,
    workspaces: ['packages/*', 'packages/react-components/*'],
  });
  write(root, 'nx.json', {});
  write(root, 'project.json', { name: 'workspace-root' });
  write(root, '.nxignore', '**/__fixtures__/**\n**/fake_node_modules/**\n');
  write(root, 'prettier.config.js', 'module.exports = {};');
  addProject(root, 'packages/alpha', '@scope/alpha', 'not-the-npm-name');
  addProject(root, 'packages/alpha-other', '@scope/alpha-other');
  addProject(root, 'packages/beta', '@scope/beta');
  addProject(root, 'packages/alpha/stories', '@scope/alpha-stories');
  addProject(root, 'packages/react-components/babel-preset-global-context', '@scope/global-context');
  addProject(root, 'packages/alpha/src/__fixtures__/fake', '@fake/fixture');
  addProject(root, 'packages/alpha/src/fake_node_modules/fake', '@fake/node-module');
  write(root, 'packages/alpha/src/__fixtures__/malformed/project.json', 'not JSON');
  write(root, 'packages/alpha/src/local/package.json', 'not JSON');
  mkdirSync(join(root, 'node_modules/@scope'), { recursive: true });
  symlinkSync(join(root, 'packages/beta'), join(root, 'node_modules/@scope/beta'), 'junction');
  return root;
}

function removeWorkspace(root: string) {
  resetWorkspaceResolver(root);
  resetWorkspaceContext();
  rmSync(root, { recursive: true, force: true });
}

describe(RULE_NAME, () => {
  const root = createWorkspace();
  const filename = join(root, 'packages/alpha/src/index.ts');
  const resolver = createWorkspaceResolver(root);
  const rule = createRule(() => resolver);
  const ruleTester = new RuleTester();

  afterAll(() => removeWorkspace(root));

  const syntax: Array<[string, (specifier: string) => string]> = [
    ['default import', source => `import value from '${source}';`],
    ['named import', source => `import { value } from '${source}';`],
    ['namespace import', source => `import * as value from '${source}';`],
    ['side-effect import', source => `import '${source}';`],
    ['type import', source => `import type { Value } from '${source}';`],
    ['inline type import', source => `import { type Value } from '${source}';`],
    ['named re-export', source => `export { value } from '${source}';`],
    ['type re-export', source => `export type { Value } from '${source}';`],
    ['inline type re-export', source => `export { type Value } from '${source}';`],
    ['star re-export', source => `export * from '${source}';`],
    ['namespace re-export', source => `export * as values from '${source}';`],
    ['star type re-export', source => `export type * from '${source}';`],
    ['dynamic import', source => `void import('${source}');`],
    ['dynamic import with options', source => `void import('${source}', { with: { type: 'json' } });`],
    ['template dynamic import', source => `void import(\`${source}\`);`],
    ['require', source => `const value = require('${source}');`],
    ['template require', source => `const value = require(\`${source}\`);`],
    ['optional require', source => `const value = require?.('${source}');`],
    ['require with extra arguments', source => `require('${source}', options);`],
    ['import-equals', source => `import value = require('${source}');`],
    ['import type equals', source => `import type Value = require('${source}');`],
    ['import type', source => `type Value = import('${source}').Value;`],
    ['typeof import type', source => `type Value = typeof import('${source}');`],
  ];

  ruleTester.run(RULE_NAME, rule, {
    valid: [
      ...syntax.map(([name, code]) => ({ name: `local ${name}`, filename, code: code('./helpers') })),
      {
        filename,
        code: `
          import { value } from '@scope/beta';
          import '@scope/alpha-other';
          import '@scope/alphabet';
          import '@scope/alpha-other/subpath';
          import 'alpha';
          import 'third-party';
          import 'node:path';
          export { value };
        `,
      },
      {
        filename,
        code: `
          import './index';
          import '../src/../src/helpers';
          import './local/helper';
          import './__fixtures__/fake/src/index';
          import './fake_node_modules/fake/src/index';
          import '../../../scripts/shared-helper';
          import '../../../package.json';
          export const value = require('../../../prettier.config.js');
        `,
      },
      {
        filename,
        code: `import '../package.json'; import '../config/tests.cjs'; import '../scripts/constants';`,
      },
      {
        filename: join(root, 'packages/react-components/babel-preset-global-context/src/transformPlugin.test.ts'),
        code: `const prettier = require('../../../../prettier.config.js');`,
      },
      {
        filename: join(root, 'packages/alpha/src/__fixtures__/fake/src/index.ts'),
        code: `import '@fake/fixture'; import '../../../../../prettier.config.js';`,
      },
      {
        filename,
        code: `
          function load(require: (name: string) => unknown) { return require('@scope/alpha'); }
          { const require = custom; require('@scope/alpha'); }
          { require('@scope/alpha'); var require = custom; }
          try {} catch (require) { require('@scope/alpha'); }
          { const { require } = custom; require('@scope/alpha'); }
          namespace.require('@scope/alpha');
          require.resolve('@scope/alpha');
        `,
      },
      {
        filename: join(root, 'packages/alpha/src/index.js'),
        languageOptions: { parser: espree, parserOptions: { ecmaVersion: 2022, sourceType: 'script' } },
        code: `module.exports = function load(require) { return require('@scope/alpha'); };`,
      },
      {
        filename,
        code: `import { require } from 'loader'; require('@scope/alpha');`,
      },
      {
        filename,
        code: `
          const part = 'alpha';
          import(\`@scope/\${part}\`);
          require(\`@scope/\${part}\`);
          import('@scope/' + part);
          require('@scope/' + part);
          require(path);
          require(...paths);
          require();
          export const value = 1;
        `,
      },
      {
        filename: join(root, 'scripts/src/shared.ts'),
        code: `import '@scope/alpha';`,
      },
      {
        code: `import '@scope/alpha';`,
      },
    ],
    invalid: [
      ...syntax.flatMap(([name, code]) =>
        ['@scope/alpha', '@scope/alpha/subpath'].map(source => ({
          name: `${name}: ${source}`,
          filename,
          code: code(source),
          errors: [{ messageId: 'selfImport' as const, data: { packageName: '@scope/alpha', specifier: source } }],
          output: null,
        })),
      ),
      ...syntax.map(([name, code]) => ({
        name: `cross-project ${name}`,
        filename,
        code: code('../../beta/src/index'),
        errors: [
          {
            messageId: 'crossProjectImport' as const,
            data: { packageName: '@scope/beta', specifier: '../../beta/src/index' },
          },
        ],
        output: null,
      })),
      {
        filename,
        code: `import '../../alpha-other/src/index';`,
        errors: [
          {
            messageId: 'crossProjectImport',
            data: { packageName: '@scope/alpha-other', specifier: '../../alpha-other/src/index' },
          },
        ],
      },
      {
        filename,
        code: `import 'packages/beta/src/index';`,
        errors: [
          {
            messageId: 'crossProjectImport',
            data: { packageName: '@scope/beta', specifier: 'packages/beta/src/index' },
          },
        ],
      },
      {
        filename,
        code: `import '../../../node_modules/@scope/beta/src/index';`,
        errors: [
          {
            messageId: 'crossProjectImport',
            data: { packageName: '@scope/beta', specifier: '../../../node_modules/@scope/beta/src/index' },
          },
        ],
      },
      {
        filename,
        code: `import '../../../node_modules/third-party/index';`,
        errors: [
          {
            messageId: 'nodeModulesImport',
            data: { specifier: '../../../node_modules/third-party/index' },
          },
        ],
      },
      {
        filename,
        code: `import '../dist/index';`,
        errors: [{ messageId: 'selfImport', data: { packageName: '@scope/alpha', specifier: '../dist/index' } }],
      },
      {
        filename,
        code: `import '../generated/api';`,
        errors: [{ messageId: 'selfImport', data: { packageName: '@scope/alpha', specifier: '../generated/api' } }],
      },
      {
        filename,
        code: `import '../stories/src/index'; import '../stories'; import '../../beta';`,
        errors: [
          {
            messageId: 'crossProjectImport',
            data: { packageName: '@scope/alpha-stories', specifier: '../stories/src/index' },
          },
          { messageId: 'crossProjectImport', data: { packageName: '@scope/alpha-stories', specifier: '../stories' } },
          { messageId: 'crossProjectImport', data: { packageName: '@scope/beta', specifier: '../../beta' } },
        ],
      },
      {
        filename: join(root, 'packages/alpha/stories/src/index.ts'),
        code: `import '@scope/alpha-stories'; import '../../src/index';`,
        errors: [
          {
            messageId: 'selfImport',
            data: { packageName: '@scope/alpha-stories', specifier: '@scope/alpha-stories' },
          },
          { messageId: 'crossProjectImport', data: { packageName: '@scope/alpha', specifier: '../../src/index' } },
        ],
      },
      {
        filename: join(root, 'packages/alpha/src/__fixtures__/fake/src/index.ts'),
        code: `import '@scope/alpha';`,
        errors: [{ messageId: 'selfImport', data: { packageName: '@scope/alpha', specifier: '@scope/alpha' } }],
      },
      {
        filename,
        code: `import ${JSON.stringify(join(root, 'packages/beta/src/index'))};`,
        errors: [
          {
            messageId: 'crossProjectImport',
            data: { packageName: '@scope/beta', specifier: join(root, 'packages/beta/src/index') },
          },
        ],
      },
      {
        filename,
        code: `import ${JSON.stringify(join(root, 'packages/alpha/src/helpers'))};`,
        errors: [
          {
            messageId: 'selfImport',
            data: { packageName: '@scope/alpha', specifier: join(root, 'packages/alpha/src/helpers') },
          },
        ],
      },
      {
        filename,
        languageOptions: { globals: { require: 'readonly' } },
        code: `require('@scope/alpha');`,
        errors: [{ messageId: 'selfImport' }],
      },
      {
        filename,
        code: `
          type require = (name: string) => unknown;
          require('@scope/alpha');
          function load(require: (name: string) => unknown) {
            { type require = unknown; require('@scope/alpha'); }
          }
        `,
        errors: [{ messageId: 'selfImport' }],
      },
      {
        filename,
        code: `require('@scope/al\\u0070ha'); import(\`@scope/al\\u0070ha\`);`,
        errors: [{ messageId: 'selfImport' }, { messageId: 'selfImport' }],
      },
    ],
  });
});

describe('configured project ownership snapshots', () => {
  let root: string;

  beforeEach(() => {
    root = createWorkspace();
  });
  afterEach(() => removeWorkspace(root));

  it('discovers once, parses each encountered manifest once, and reuses traversed directories', () => {
    const resolver = createWorkspaceResolver(root);
    expect(resolver.stats.discoveries).toBe(0);
    expect(resolver.ownerOfFile(join(root, 'packages/alpha/src/components/one.ts'))?.name).toBe('@scope/alpha');
    expect(resolver.stats).toEqual({ discoveries: 1, manifestReads: 1, directoryLookups: 2 });
    const stats = { ...resolver.stats };
    resolver.ownerOfFile(join(root, 'packages/alpha/src/components/two.ts'));
    resolver.ownerOfFile(join(root, 'packages/alpha/src/helper.ts'));
    expect(resolver.stats).toEqual(stats);
    resolver.ownerOfFile(join(root, 'packages/beta/src/index.ts'));
    resolver.ownerOfFile(join(root, 'packages/beta/src/other.ts'));
    expect(resolver.stats).toEqual({ discoveries: 1, manifestReads: 2, directoryLookups: 3 });
  });

  it('shares one lazy resolver for normalized roots and isolates other workspaces', () => {
    const first = getWorkspaceResolver(root);
    expect(getWorkspaceResolver(join(root, 'packages', '..'))).toBe(first);
    expect(first.stats.discoveries).toBe(0);
    const other = createWorkspace();
    try {
      const otherResolver = getWorkspaceResolver(other);
      expect(otherResolver).not.toBe(first);
      expect(first.ownerOfFile(join(root, 'packages/alpha/src/index.ts'))?.name).toBe('@scope/alpha');
      expect(otherResolver.ownerOfFile(join(other, 'packages/beta/src/index.ts'))?.name).toBe('@scope/beta');
      resetWorkspaceResolver(root);
      expect(getWorkspaceResolver(root)).not.toBe(first);
      expect(getWorkspaceResolver(other)).toBe(otherResolver);
    } finally {
      removeWorkspace(other);
    }
  });

  it('ignores artificial manifests but discovers genuine nested and package-workspace projects', () => {
    addProject(root, 'packages/alpha/new-nested', '@scope/nested', 'unrelated-nx-name');
    write(root, 'packages/package-only/package.json', { name: '@scope/package-only' });
    const resolver = createWorkspaceResolver(root);
    expect(resolver.ownerOfFile(join(root, 'packages/alpha/src/__fixtures__/fake/src/a.ts'))?.name).toBe(
      '@scope/alpha',
    );
    expect(resolver.ownerOfFile(join(root, 'packages/alpha/src/__fixtures__/malformed/src/a.ts'))?.name).toBe(
      '@scope/alpha',
    );
    expect(resolver.ownerOfFile(join(root, 'packages/alpha/src/fake_node_modules/fake/src/a.ts'))?.name).toBe(
      '@scope/alpha',
    );
    expect(resolver.ownerOfFile(join(root, 'packages/alpha/src/local/helper.ts'))?.name).toBe('@scope/alpha');
    expect(resolver.ownerOfFile(join(root, 'packages/alpha/new-nested/src/index.ts'))?.name).toBe('@scope/nested');
    expect(resolver.ownerOfFile(join(root, 'packages/package-only/src/index.ts'))?.name).toBe('@scope/package-only');
    expect(resolver.ownerOfFile(join(root, 'packages/alpha-other/src/index.ts'))?.name).toBe('@scope/alpha-other');
  });

  it('does not treat a configured workspace root or outside paths as dependency packages', () => {
    write(root, 'project.json', { name: 'workspace-root', root: '' });
    const resolver = createWorkspaceResolver(root);
    expect(resolver.ownerOfFile(join(root, 'prettier.config.js'))).toBeNull();
    expect(resolver.ownerOfFile(join(root, 'scripts/shared-helper.js'))).toBeNull();
    expect(resolver.ownerOfFile(join(root, '../elsewhere.ts'))).toBeNull();
    expect(resolver.stats.manifestReads).toBe(0);
  });

  it('rebuilds cached package names and membership after explicitly resetting both snapshots', () => {
    const before = getWorkspaceResolver(root);
    const alpha = join(root, 'packages/alpha/src/index.ts');
    const nested = join(root, 'packages/alpha/new-nested/src/index.ts');
    expect(before.ownerOfFile(alpha)?.name).toBe('@scope/alpha');
    expect(before.ownerOfFile(nested)?.name).toBe('@scope/alpha');
    write(root, 'packages/alpha/package.json', { name: '@scope/renamed' });
    addProject(root, 'packages/alpha/new-nested', '@scope/nested');
    expect(before.ownerOfFile(alpha)?.name).toBe('@scope/alpha');
    expect(before.ownerOfFile(nested)?.name).toBe('@scope/alpha');

    // Nx owns its own filesystem snapshot; refresh it before rebuilding resolver metadata.
    resetWorkspaceContext();
    expect(getWorkspaceResolver(root)).toBe(before);
    resetWorkspaceResolver(join(root, 'packages', '..'));
    const after = getWorkspaceResolver(root);
    expect(after).not.toBe(before);
    expect(after.stats.discoveries).toBe(0);
    expect(after.ownerOfFile(alpha)?.name).toBe('@scope/renamed');
    expect(after.ownerOfFile(nested)?.name).toBe('@scope/nested');
    expect(after.stats.discoveries).toBe(1);
    rmSync(join(root, 'packages/alpha/new-nested'), { recursive: true });
    resetWorkspaceContext();
    resetWorkspaceResolver(root);
    expect(getWorkspaceResolver(root).ownerOfFile(nested)?.name).toBe('@scope/renamed');
  });

  it.each([
    undefined,
    null,
    123,
    '',
    '@scope',
    '@scope/',
    'bad name',
    '../escape',
    'Uppercase',
    '_bad',
    'node_modules',
  ])('reports invalid npm names (%s), caching the metadata failure until a fresh resolver', name => {
    write(root, 'packages/alpha/package.json', { name });
    const resolver = createWorkspaceResolver(root);
    const file = join(root, 'packages/alpha/src/index.ts');
    expect(() => resolver.ownerOfFile(file)).toThrow('valid npm package name');
    expect(() => resolver.ownerOfFile(file)).toThrow(join(root, 'packages/alpha/package.json'));
    expect(resolver.stats.manifestReads).toBe(1);
    write(root, 'packages/alpha/package.json', { name: '@scope/fixed' });
    expect(() => resolver.ownerOfFile(file)).toThrow('valid npm package name');
    expect(createWorkspaceResolver(root).ownerOfFile(file)?.name).toBe('@scope/fixed');
  });

  it.each(['missing', 'malformed', 'non-object'])('reports %s package metadata at a real project root', kind => {
    const resolver = createWorkspaceResolver(root);
    resolver.ownerOfFile(join(root, 'packages/beta/src/index.ts'));
    const path = join(root, 'packages/alpha/package.json');
    if (kind === 'missing') {
      rmSync(path);
    } else {
      writeFileSync(path, kind === 'malformed' ? 'not JSON' : 'null');
    }
    expect(() => resolver.ownerOfFile(join(root, 'packages/alpha/src/index.ts'))).toThrow('package ownership metadata');
  });

  it('reports and caches project discovery failures rather than disabling enforcement', () => {
    write(root, 'packages/beta/project.json', 'not JSON');
    const resolver = createWorkspaceResolver(root);
    const file = join(root, 'packages/alpha/src/index.ts');
    expect(() => resolver.ownerOfFile(file)).toThrow('Cannot discover configured projects');
    expect(() => resolver.ownerOfFile(file)).toThrow('Cannot discover configured projects');
    expect(resolver.stats.discoveries).toBe(1);
    expect(resolver.stats.manifestReads).toBe(0);
  });

  it('rejects project roots outside the workspace with explicit configuration errors', () => {
    write(root, 'packages/beta/project.json', { name: 'beta', root: '../outside' });
    const resolver = createWorkspaceResolver(root);
    expect(() => resolver.ownerOfFile(join(root, 'packages/alpha/src/index.ts'))).toThrow('outside workspace');
  });
});
