import { CreateNodesContextV2 } from '@nx/devkit';

import { TempFs } from './testing-utils/index';
import { createNodesV2 } from './type-check-plugin';

describe(`type-check-plugin`, () => {
  const [, createNodesFunction] = createNodesV2;
  let context: CreateNodesContextV2;
  let tempFs: TempFs;
  let cwd: string;

  beforeEach(async () => {
    tempFs = new TempFs('test');
    cwd = process.cwd();
    process.chdir(tempFs.tempDir);

    context = {
      nxJsonConfiguration: {
        namedInputs: {
          default: ['{projectRoot}/**/*'],
          production: ['!{projectRoot}/**/*.spec.ts'],
        },
      },
      workspaceRoot: tempFs.tempDir,
    };

    await tempFs.createFiles({
      'proj/project.json': '{}',
      'proj/package.json': '{}',
    });
  });

  afterEach(() => {
    jest.resetModules();
    tempFs.cleanup();
    process.chdir(cwd);
  });

  it('should create nodes', async () => {
    await tempFs.createFiles({
      'proj/tsconfig.json': `{}`,
      'proj/tsconfig.lib.json': '{}',
      'proj/tsconfig.spec.json': '{}',
    });
    const results = await createNodesFunction(['proj/tsconfig.json'], { targetName: 'type-check' }, context);

    expect(results).toMatchInlineSnapshot(`
      Array [
        Array [
          "proj/tsconfig.json",
          Object {
            "projects": Object {
              "proj": Object {
                "targets": Object {
                  "type-check": Object {
                    "cache": true,
                    "dependsOn": Array [
                      "build",
                      "^build",
                    ],
                    "executor": "@fluentui/workspace-plugin:type-check",
                    "inputs": Array [
                      "default",
                      "^production",
                      "{projectRoot}/tsconfig.json",
                      "{projectRoot}/tsconfig*.json",
                      "{workspaceRoot}/tsconfig.base.json",
                      Object {
                        "externalDependencies": Array [
                          "typescript",
                        ],
                      },
                    ],
                    "metadata": Object {
                      "description": "Type check code with TypeScript",
                      "technologies": Array [
                        "typescript",
                      ],
                    },
                  },
                },
              },
            },
          },
        ],
      ]
    `);
  });

  it.each(['packages/react-components/react-utilities', 'packages/react-components/react-button/library'])(
    'hashes dependency declarations and tooling for %s',
    async root => {
      await tempFs.createFiles({
        [`${root}/project.json`]: '{}',
        [`${root}/package.json`]: '{}',
        [`${root}/tsconfig.json`]: JSON.stringify({ extends: '../../../tsconfig.base.all.json' }),
      });
      const results = await createNodesFunction([`${root}/tsconfig.json`], {}, context);
      const target = results[0][1].projects?.[root]?.targets?.['type-check'];
      expect(target?.dependsOn).toEqual(['build', '^build']);
      expect(target?.inputs).toEqual([
        'default',
        '^packageJson',
        'declarationOutputs',
        '{workspaceRoot}/package.json',
        '{workspaceRoot}/yarn.lock',
        '{workspaceRoot}/.yarnrc.yml',
        '{workspaceRoot}/typings/**/*',
        '{workspaceRoot}/tools/workspace-plugin/src/executors/type-check/**/*',
        '{workspaceRoot}/tools/workspace-plugin/src/plugins/type-check-plugin.ts',
        '{workspaceRoot}/tools/workspace-plugin/src/plugins/shared.ts',
        '{projectRoot}/tsconfig.json',
        '{projectRoot}/tsconfig*.json',
        '{workspaceRoot}/tsconfig.base.all.json',
        { externalDependencies: ['typescript'] },
      ]);
    },
  );

  it('should depend on babel-preset-storybook-full-source:build when .storybook references root config', async () => {
    await tempFs.createFiles({
      'proj/tsconfig.json': '{}',
      'proj/.storybook/tsconfig.json': '{}',
      'proj/.storybook/main.js': "const rootMain = require('../../../.storybook/main');\nmodule.exports = rootMain;",
    });
    const results = await createNodesFunction(['proj/tsconfig.json'], { targetName: 'type-check' }, context);
    const typeCheck = results[0][1].projects?.proj?.targets?.['type-check'];

    expect(typeCheck?.inputs).toContain('^production');
    expect(typeCheck?.inputs).not.toContain('declarationOutputs');
    expect(typeCheck?.dependsOn).toEqual([
      'build',
      '^build',
      { projects: ['babel-preset-storybook-full-source'], target: 'build' },
    ]);
    expect(typeCheck?.inputs).toEqual(
      expect.arrayContaining([
        '{workspaceRoot}/.storybook/**',
        {
          input: 'production',
          projects: ['babel-preset-storybook-full-source', 'react-storybook-addon-export-to-sandbox'],
        },
      ]),
    );
  });

  it('should not depend on babel-preset-storybook-full-source:build for standalone .storybook configs', async () => {
    await tempFs.createFiles({
      'proj/tsconfig.json': '{}',
      'proj/.storybook/tsconfig.json': '{}',
      'proj/.storybook/main.cjs': 'module.exports = { stories: [] };',
    });
    const results = await createNodesFunction(['proj/tsconfig.json'], { targetName: 'type-check' }, context);
    const typeCheck = results[0][1].projects?.proj?.targets?.['type-check'];

    expect(typeCheck?.dependsOn).toEqual(['build', '^build']);
    expect(typeCheck?.inputs).not.toContain('{workspaceRoot}/.storybook/**');
    expect(typeCheck?.inputs).not.toContainEqual({
      input: 'production',
      projects: ['babel-preset-storybook-full-source', 'react-storybook-addon-export-to-sandbox'],
    });
  });

  it('should not add a self-dependency on babel-preset-storybook-full-source', async () => {
    await tempFs.createFiles({
      'packages/react-components/babel-preset-storybook-full-source/project.json': '{}',
      'packages/react-components/babel-preset-storybook-full-source/package.json': '{}',
      'packages/react-components/babel-preset-storybook-full-source/tsconfig.json': '{}',
      'packages/react-components/babel-preset-storybook-full-source/.storybook/tsconfig.json': '{}',
      'packages/react-components/babel-preset-storybook-full-source/.storybook/main.js':
        "module.exports = require('../../../.storybook/main');",
    });
    const results = await createNodesFunction(
      ['packages/react-components/babel-preset-storybook-full-source/tsconfig.json'],
      { targetName: 'type-check' },
      context,
    );
    const typeCheck =
      results[0][1].projects?.['packages/react-components/babel-preset-storybook-full-source']?.targets?.['type-check'];

    expect(typeCheck?.dependsOn).toEqual(['build', '^build']);
  });

  it('should include the extended root tsconfig variant in inputs', async () => {
    await tempFs.createFiles({
      'proj/tsconfig.json': JSON.stringify({ extends: '../tsconfig.base.all.json' }),
    });
    const results = await createNodesFunction(['proj/tsconfig.json'], { targetName: 'type-check' }, context);
    const typeCheck = results[0][1].projects?.proj?.targets?.['type-check'];

    expect(typeCheck?.inputs).toContain('{workspaceRoot}/tsconfig.base.all.json');
    expect(typeCheck?.inputs).not.toContain('{workspaceRoot}/tsconfig.base.json');
  });
});
