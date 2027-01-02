import {
  CreateNodesContextV2,
  CreateNodesResultV2,
  PostTasksExecutionContext,
  ProjectConfiguration,
  TaskResult,
  serializeJson,
} from '@nx/devkit';
import { existsSync, readFileSync } from 'node:fs';

import { TempFs } from './testing-utils/index';
import { WorkspacePluginOptions, createNodesV2, postTasksExecution } from './workspace-plugin';
import { PackageJson } from '../types';

const createTaskResult = (id: string, status: TaskResult['status']): TaskResult => ({
  task: { id } as TaskResult['task'],
  status,
  code: status === 'failure' ? 1 : 0,
});

const postTasksExecutionContext: PostTasksExecutionContext = {
  id: 'test-run',
  workspaceRoot: '/test',
  nxJsonConfiguration: {},
  argv: [],
  startTime: 0,
  endTime: 1,
  taskResults: {
    'successful-project:build': createTaskResult('successful-project:build', 'success'),
    'failed-project:type-check': createTaskResult('failed-project:type-check', 'failure'),
  },
};

describe(`workspace-plugin`, () => {
  const [, createNodesFunction] = createNodesV2;
  const originalEnv = process.env;
  let context: CreateNodesContextV2;
  let tempFs: TempFs;
  let cwd: string;
  const options: WorkspacePluginOptions = {
    reactIntegrationTesting: {
      reactVersions: ['17', '18'],
    },
  };

  beforeEach(async () => {
    tempFs = new TempFs('test');
    cwd = process.cwd();
    process.chdir(tempFs.tempDir);
    process.env = { ...originalEnv };
    delete process.env.GITHUB_ACTIONS;
    delete process.env.TF_BUILD;
    delete process.env.FLUENT_NX_TELEMETRY_FILE;

    context = {
      nxJsonConfiguration: {
        namedInputs: {
          default: ['{projectRoot}/**/*'],
          production: ['!{projectRoot}/**/*.spec.ts'],
        },
      },
      workspaceRoot: tempFs.tempDir,
    };
  });

  afterEach(() => {
    process.env = originalEnv;
    jest.restoreAllMocks();
    jest.resetModules();
    tempFs.cleanup();
    process.chdir(cwd);
  });

  it('only appends task metadata when telemetry is enabled, outside CI too', async () => {
    const id = 'react-button:build-js';
    const result = createTaskResult(id, 'success');
    Object.assign(result.task, {
      target: { project: 'react-button', target: 'build-js' },
      hash: '1234567890123456',
      startTime: 100,
      endTime: 145,
    });
    const execution = {
      ...postTasksExecutionContext,
      taskResults: { [id]: { ...result, terminalOutput: 'private output' } },
    };
    const file = 'tasks.jsonl';
    await postTasksExecution(undefined, execution);
    expect(existsSync(file)).toBe(false);
    process.env.FLUENT_NX_TELEMETRY_FILE = file;
    await postTasksExecution(undefined, execution);
    await postTasksExecution(undefined, execution);
    const record = {
      taskId: id,
      project: 'react-button',
      target: 'build-js',
      hash: '1234567890123456',
      status: 'success',
      startTime: 100,
      endTime: 145,
      durationMs: 45,
    };
    expect(
      readFileSync(file, 'utf8')
        .trim()
        .split('\n')
        .map(line => JSON.parse(line)),
    ).toEqual([record, record]);
  });

  it('should report failed tasks as GitHub Actions errors even when telemetry cannot be written', async () => {
    process.env.FLUENT_NX_TELEMETRY_FILE = tempFs.tempDir;
    process.env.GITHUB_ACTIONS = 'true';
    const consoleLog = jest.spyOn(console, 'log').mockImplementation();

    await postTasksExecution(undefined, postTasksExecutionContext);

    expect(consoleLog).toHaveBeenCalledTimes(1);
    expect(consoleLog).toHaveBeenCalledWith('::error::Nx task failed: failed-project:type-check');
  });

  it('should report failed tasks as Azure Pipelines errors', async () => {
    process.env.TF_BUILD = 'true';
    const consoleLog = jest.spyOn(console, 'log').mockImplementation();

    await postTasksExecution(undefined, postTasksExecutionContext);

    expect(consoleLog).toHaveBeenCalledTimes(1);
    expect(consoleLog).toHaveBeenCalledWith('##vso[task.logissue type=error]Nx task failed: failed-project:type-check');
  });

  it('should not report failed tasks outside CI', async () => {
    const consoleLog = jest.spyOn(console, 'log').mockImplementation();

    await postTasksExecution(undefined, postTasksExecutionContext);

    expect(consoleLog).not.toHaveBeenCalled();
  });

  it('should create nodes with clean,format targets for any project', async () => {
    await tempFs.createFiles({
      'proj/project.json': serializeJson({}),
      'proj/package.json': serializeJson({}),
    });
    const results = await createNodesFunction(['proj/project.json'], options, context);

    expect(getTargetsNames(results)).toEqual(['clean', 'format', 'type-check']);
  });

  it('should add the test target when a jest.config.cjs (type:module) exists', async () => {
    await tempFs.createFiles({
      'proj/project.json': serializeJson({}),
      'proj/package.json': serializeJson({ type: 'module' }),
      'proj/jest.config.cjs': 'module.exports = {}',
    });
    const results = await createNodesFunction(['proj/project.json'], options, context);

    expect(getTargetsNames(results)).toContain('test');
  });

  it('should add the attw target only for published esm first projects that declare exports', async () => {
    await tempFs.createFiles({
      'with-exports/project.json': serializeJson({ projectType: 'library', tags: ['vNext'] }),
      'with-exports/package.json': serializeJson({ type: 'module', exports: { '.': './lib/index.js' } }),
      'no-exports/project.json': serializeJson({ projectType: 'library', tags: ['vNext'] }),
      'no-exports/package.json': serializeJson({ type: 'module' }),
      'private-with-exports/project.json': serializeJson({ projectType: 'library', tags: ['vNext'] }),
      'private-with-exports/package.json': serializeJson({
        private: true,
        type: 'module',
        exports: { '.': './lib/index.js' },
      }),
      'commonjs-first/project.json': serializeJson({ projectType: 'library', tags: ['vNext'] }),
      'commonjs-first/package.json': serializeJson({ exports: { '.': './lib-commonjs/index.js' } }),
    });

    const withExports = await createNodesFunction(['with-exports/project.json'], options, context);
    const noExports = await createNodesFunction(['no-exports/project.json'], options, context);
    const privateWithExports = await createNodesFunction(['private-with-exports/project.json'], options, context);
    const commonjsFirst = await createNodesFunction(['commonjs-first/project.json'], options, context);

    expect(getTargetsNames(withExports, 'with-exports')).toContain('attw');
    expect(getTargets(withExports, 'with-exports')?.attw).toMatchObject({
      executor: 'nx:run-commands',
      dependsOn: ['build'],
      inputs: ['default', '^production', { externalDependencies: ['@arethetypeswrong/cli'] }],
      options: { cwd: 'with-exports', command: expect.stringContaining('attw --pack --profile node16') },
    });
    expect(getTargetsNames(noExports, 'no-exports')).not.toContain('attw');
    expect(getTargetsNames(privateWithExports, 'private-with-exports')).not.toContain('attw');
    // CommonJS-first packages always report inherent `CJS default export` interop findings
    expect(getTargetsNames(commonjsFirst, 'commonjs-first')).not.toContain('attw');
  });

  it.each([
    ['array', ['packages/*', '!packages/excluded']],
    ['object', { packages: ['packages/*', '!packages/excluded'] }],
  ])(
    'should use project-scoped lint inputs without workspace-wide manifest globs from %s patterns',
    async (_format, workspaces) => {
      await tempFs.createFiles({
        'package.json': serializeJson({ workspaces }),
        'proj/project.json': serializeJson({}),
        'proj/package.json': serializeJson({}),
        'proj/eslint.config.js': 'module.exports = {}',
      });
      const results = await createNodesFunction(['proj/project.json'], options, context);
      const lint = getTargets(results)?.lint;

      expect(lint?.inputs).toEqual([
        'default',
        '^production',
        '^packageJson',
        '{projectRoot}/eslint.config.{js,cjs,mjs}',
        '{workspaceRoot}/eslint.config.{js,cjs,mjs}',
        '{workspaceRoot}/packages/eslint-plugin/src/**/*.js',
        '{workspaceRoot}/package.json',
        '{workspaceRoot}/tools/workspace-plugin/src/plugins/workspace-manifest-index.js',
        { runtime: 'node ./tools/workspace-plugin/src/plugins/workspace-manifest-index.js' },
        { externalDependencies: ['eslint', 'eslint-plugin-import', 'minimatch'] },
      ]);
      expect(lint?.inputs).not.toContainEqual(expect.stringMatching(/^!?\{workspaceRoot\}\/.*\*.*\/package\.json$/));
      expect(lint?.dependsOn).toBeUndefined();
    },
  );

  it('should use batched workspace-plugin:lint executor for validated vNext packages under packages/react-components', async () => {
    await tempFs.createFiles({
      'packages/react-components/react-foo/library/project.json': serializeJson({
        projectType: 'library',
        tags: ['vNext'],
      }),
      'packages/react-components/react-foo/library/package.json': serializeJson({}),
      'packages/react-components/react-foo/library/eslint.config.cjs': 'module.exports = [];',
      'packages/react-components/react-foo/library/src/index.ts': 'export const a = 1;',
      'packages/react-components/react-bar/project.json': serializeJson({
        projectType: 'library',
        tags: ['vNext'],
      }),
      'packages/react-components/react-bar/package.json': serializeJson({}),
      'packages/react-components/react-bar/eslint.config.js': "module.exports = [{ rules: { packageDir: ['.'] } }];",
      'packages/react-components/react-bar/src/index.ts': 'export const b = 2;',
    });

    const validResults = await createNodesFunction(
      ['packages/react-components/react-foo/library/project.json'],
      options,
      context,
    );
    const packageDirResults = await createNodesFunction(
      ['packages/react-components/react-bar/project.json'],
      options,
      context,
    );

    const batchedLint = getTargets(validResults, 'packages/react-components/react-foo/library')?.lint;
    expect(batchedLint).toMatchObject({
      executor: '@fluentui/workspace-plugin:lint',
      cache: true,
      inputs: expect.arrayContaining([
        '^production',
        '{workspaceRoot}/tools/workspace-plugin/src/executors/lint/**',
        '{workspaceRoot}/tools/workspace-plugin/executors.json',
      ]),
      outputs: ['{options.outputFile}', '{projectRoot}/{options.outputFile}'],
      options: { lintTargets: ['src'] },
    });

    const fallbackLint = getTargets(packageDirResults, 'packages/react-components/react-bar')?.lint;
    expect(fallbackLint).toMatchObject({
      executor: 'nx:run-commands',
      cache: true,
      inputs: expect.arrayContaining(['^production']),
      outputs: ['{options.outputFile}', '{projectRoot}/{options.outputFile}'],
      options: { cwd: 'packages/react-components/react-bar', command: 'eslint src' },
    });
  });

  it('should include react-components umbrella files in lint inputs only for vNext stories projects', async () => {
    await tempFs.createFiles({
      'stories-proj/project.json': serializeJson({ tags: ['vNext', 'type:stories'] }),
      'stories-proj/package.json': serializeJson({}),
      'stories-proj/eslint.config.js': 'module.exports = {}',
      'lib-proj/project.json': serializeJson({ tags: ['vNext'] }),
      'lib-proj/package.json': serializeJson({}),
      'lib-proj/eslint.config.js': 'module.exports = {}',
    });

    const storiesResults = await createNodesFunction(['stories-proj/project.json'], options, context);
    const libResults = await createNodesFunction(['lib-proj/project.json'], options, context);

    expect(getTargets(storiesResults, 'stories-proj')?.lint?.inputs).toEqual(
      expect.arrayContaining([
        '{workspaceRoot}/packages/react-components/react-components/package.json',
        '{workspaceRoot}/packages/react-components/react-components/src/unstable/index.ts',
      ]),
    );
    expect(storiesResults[0][1].projects?.['stories-proj']?.namedInputs).toEqual({
      lintExtra: [
        '{workspaceRoot}/packages/react-components/react-components/package.json',
        '{workspaceRoot}/packages/react-components/react-components/src/unstable/index.ts',
      ],
    });
    expect(libResults[0][1].projects?.['lib-proj']?.namedInputs).toBeUndefined();
    expect(getTargets(libResults, 'lib-proj')?.lint?.inputs).not.toContain(
      '{workspaceRoot}/packages/react-components/react-components/package.json',
    );
    expect(getTargets(libResults, 'lib-proj')?.lint?.inputs).not.toContain(
      '{workspaceRoot}/packages/react-components/react-components/src/unstable/index.ts',
    );
  });

  it('should add lint,test task only if configuration exists', async () => {
    await tempFs.createFiles({
      'proj/project.json': serializeJson({}),
      'proj/package.json': serializeJson({}),
      'proj/eslint.config.js': 'module.exports = {}',
      'proj/jest.config.js': 'module.exports = {}',
      'proj/monosize.config.mjs': 'export default {}',
    });
    const results = await createNodesFunction(['proj/project.json'], options, context);
    const targets = getTargets(results);

    expect(targets?.lint).toMatchInlineSnapshot(`
      Object {
        "cache": true,
        "executor": "nx:run-commands",
        "inputs": Array [
          "default",
          "^production",
          "^packageJson",
          "{projectRoot}/eslint.config.{js,cjs,mjs}",
          "{workspaceRoot}/eslint.config.{js,cjs,mjs}",
          "{workspaceRoot}/packages/eslint-plugin/src/**/*.js",
          "{workspaceRoot}/package.json",
          "{workspaceRoot}/tools/workspace-plugin/src/plugins/workspace-manifest-index.js",
          Object {
            "runtime": "node ./tools/workspace-plugin/src/plugins/workspace-manifest-index.js",
          },
          Object {
            "externalDependencies": Array [
              "eslint",
              "eslint-plugin-import",
              "minimatch",
            ],
          },
        ],
        "metadata": Object {
          "description": "Runs ESLint on project",
          "help": Object {
            "command": "yarn run -T eslint --help",
            "example": Object {
              "options": Object {
                "max-warnings": 0,
              },
            },
          },
          "technologies": Array [
            "eslint",
          ],
        },
        "options": Object {
          "command": "eslint src",
          "cwd": "proj",
        },
        "outputs": Array [
          "{options.outputFile}",
          "{projectRoot}/{options.outputFile}",
        ],
      }
    `);

    expect(targets?.lint?.dependsOn).toBeUndefined();
    expect(targets?.lint?.inputs).not.toContain(
      '{workspaceRoot}/packages/react-components/react-components/package.json',
    );

    expect(targets?.test).toMatchInlineSnapshot(`
      Object {
        "cache": true,
        "command": "jest",
        "inputs": Array [
          "default",
          "^production",
          "{workspaceRoot}/jest.preset.js",
          "{workspaceRoot}/scripts/jest/src/shared.js",
          "{workspaceRoot}/scripts/jest/src/conformance-cache-env.js",
          Object {
            "externalDependencies": Array [
              "jest",
            ],
          },
        ],
        "metadata": Object {
          "description": "Run Jest Tests",
          "help": Object {
            "command": "yarn run -T jest --help",
            "example": Object {
              "options": Object {
                "coverage": true,
              },
            },
          },
          "technologies": Array [
            "jest",
          ],
        },
        "options": Object {
          "cwd": "proj",
          "passWithNoTests": true,
        },
        "outputs": Array [
          "{projectRoot}/coverage",
        ],
      }
    `);

    // bundle-size target should be added when monosize config exists
    expect(targets?.['bundle-size']).toMatchInlineSnapshot(`
      Object {
        "cache": true,
        "command": "monosize measure",
        "inputs": Array [
          "^production",
          Object {
            "dependentTasksOutputFiles": "**/*",
            "transitive": true,
          },
          "{workspaceRoot}/monosize.config.mjs",
          "{projectRoot}/monosize.config.mjs",
          "{projectRoot}/package.json",
          "{projectRoot}/bundle-size",
          "{projectRoot}/src/**/*.{ts,tsx}",
          Object {
            "externalDependencies": Array [
              "monosize",
              "monosize-bundler-webpack",
            ],
          },
        ],
        "metadata": Object {
          "help": Object {
            "command": "yarn run -T monosize measure --help",
            "example": Object {},
          },
          "technologies": Array [
            "monosize",
          ],
        },
        "options": Object {
          "cwd": "proj",
        },
        "outputs": Array [
          "{projectRoot}/dist/bundle-size",
        ],
      }
    `);
  });

  it('should add the verify-bundle-isolation target only when a bundle-isolation.config.json exists', async () => {
    await tempFs.createFiles({
      'with-config/project.json': serializeJson({}),
      'with-config/package.json': serializeJson({}),
      'with-config/bundle-isolation.config.json': serializeJson({}),
      'no-config/project.json': serializeJson({}),
      'no-config/package.json': serializeJson({}),
      // a monosize fixtures dir alone must not be mistaken for an isolation opt-in
      'no-config/bundle-size/A.fixture.js': '',
    });

    const withConfig = await createNodesFunction(['with-config/project.json'], options, context);
    const noConfig = await createNodesFunction(['no-config/project.json'], options, context);

    expect(getTargetsNames(noConfig, 'no-config')).not.toContain('verify-bundle-isolation');
    expect(getTargets(withConfig, 'with-config')?.['verify-bundle-isolation']).toEqual({
      cache: true,
      dependsOn: ['build-js', '^build-js'],
      command: 'verify-bundle-isolation',
      options: { cwd: 'with-config' },
      inputs: [
        'default',
        '^default',
        { dependentTasksOutputFiles: '**/*', transitive: true },
        '{workspaceRoot}/tools/verify-bundle-isolation/**',
        { externalDependencies: ['ajv', 'webpack'] },
      ],
      outputs: ['{projectRoot}/dist/bundle-isolation'],
      metadata: {
        technologies: ['webpack'],
        description: 'Assert entry points do not bundle runtimes the package is meant to stay free of',
      },
    });
  });

  it('should include test files in e2e inputs for Cypress and Playwright projects', async () => {
    await tempFs.createFiles({
      'cy-proj/project.json': serializeJson({ name: 'cy-proj', projectType: 'library', tags: ['vNext'] }),
      'cy-proj/package.json': serializeJson({ name: '@proj/cy-proj', private: true }),
      'cy-proj/cypress.config.ts': 'export default {}',
      'cy-proj/tsconfig.cy.json': serializeJson({}),
      'pw-proj/project.json': serializeJson({ name: 'pw-proj', projectType: 'library', tags: ['vNext'] }),
      'pw-proj/package.json': serializeJson({ name: '@proj/pw-proj', private: true }),
      'pw-proj/playwright.config.ts': 'export default {}',
      'pw-proj/tsconfig.spec.json': serializeJson({}),
    });

    const cyResults = await createNodesFunction(['cy-proj/project.json'], options, context);
    const pwResults = await createNodesFunction(['pw-proj/project.json'], options, context);
    const cyE2e = getTargets(cyResults, 'cy-proj')?.e2e;
    const pwE2e = getTargets(pwResults, 'pw-proj')?.e2e;

    expect(cyE2e?.command).toBe('cypress run --component');
    expect(cyE2e?.metadata?.help?.command).toBe('yarn run -T cypress run --help');
    expect(cyE2e?.inputs).not.toContain('!{projectRoot}/**/?(*.)+cy.[jt]s?(x)?');
    expect(cyE2e?.inputs).not.toContain('!{projectRoot}/**/?(*.)+spec.[jt]s?(x)?');

    expect(pwE2e?.command).toBe('playwright test');
    expect(pwE2e?.metadata?.help?.command).toBe('yarn run -T playwright test --help');
    expect(pwE2e?.inputs).not.toContain('!{projectRoot}/**/?(*.)+spec.[jt]s?(x)?');
    expect(pwE2e?.inputs).not.toContain('!{projectRoot}/**/?(*.)+spec-e2e.[jt]s?(x)?');
  });

  describe(`v9 project nodes`, () => {
    describe(`React Integration Tester config`, () => {
      it(`should not create atomized targets if project doesnt have required configurations`, async () => {
        await tempFs.createFiles({
          'proj/library/project.json': serializeJson({
            root: 'proj',
            name: 'proj',
            projectType: 'library',
            tags: ['vNext'],
          } satisfies ProjectConfiguration),
          'proj/library/package.json': serializeJson({
            name: '@proj/proj',
            private: true,
          } satisfies Partial<PackageJson>),
        });
        const results = await createNodesFunction(['proj/library/project.json'], options, context);

        const targets = getTargets(results, 'proj/library')!;

        expect(targets['react-integration-testing'].dependsOn).toEqual([]);
        expect(targets['react-integration-testing--17']).toBeUndefined();
        expect(targets['react-integration-testing--18']).toBeUndefined();
      });

      it(`should not create atomized targets if project is explicitly excluded via plugin config#exclude`, async () => {
        await tempFs.createFiles({
          'proj/library/project.json': serializeJson({
            root: 'proj',
            name: 'proj',
            projectType: 'library',
            tags: ['vNext'],
          } satisfies ProjectConfiguration),
          'proj/library/package.json': serializeJson({
            name: '@proj/proj',
            private: true,
          } satisfies Partial<PackageJson>),
          'proj/stories/project.json': serializeJson({
            root: 'proj/stories',
            name: 'proj-stories',
            tags: ['type:stories', 'vNext'],
          } satisfies ProjectConfiguration),
        });
        const results = await createNodesFunction(
          ['proj/library/project.json'],
          { reactIntegrationTesting: { exclude: ['proj'], reactVersions: ['17', '18'] } },
          context,
        );

        const targets = getTargets(results, 'proj/library')!;

        expect(targets['react-integration-testing']).toEqual(undefined);
        expect(targets['react-integration-testing--17']).toBeUndefined();
        expect(targets['react-integration-testing--18']).toBeUndefined();
      });

      it(`should create "--type-check" including "--prepare" atomized targets for "stories" projects`, async () => {
        await tempFs.createFiles({
          'proj/library/project.json': serializeJson({
            root: 'proj',
            name: 'proj',
            projectType: 'library',
            tags: ['vNext'],
          } satisfies ProjectConfiguration),
          'proj/library/package.json': serializeJson({
            name: '@proj/proj',
            private: true,
          } satisfies Partial<PackageJson>),
          'proj/stories/project.json': serializeJson({
            root: 'proj/stories',
            name: 'proj-stories',
            tags: ['type:stories', 'vNext'],
          } satisfies ProjectConfiguration),
          'proj/stories/package.json': serializeJson({
            name: '@proj/proj-stories',
            private: true,
          } satisfies Partial<PackageJson>),
        });

        const results = await createNodesFunction(['proj/stories/project.json'], options, context);

        const targets = getTargets(results, 'proj/stories')!;

        expect(targets['react-integration-testing--17--type-check']).toMatchInlineSnapshot(`
          Object {
            "cache": true,
            "command": "rit --project-id ci --react 17 --run type-check --verbose",
            "dependsOn": Array [
              "react-integration-testing--17--prepare",
              "^build",
            ],
            "inputs": Array [
              "default",
              "production",
              "^production",
              "{workspaceRoot}/jest.preset.js",
              "{workspaceRoot}/scripts/jest/src/shared.js",
              "{workspaceRoot}/scripts/jest/src/conformance-cache-env.js",
              "{workspaceRoot}/tools/react-integration-tester/**",
            ],
            "metadata": Object {
              "description": "Run react integration tests against React 17",
              "help": Object {
                "command": "yarn run -T rit --help",
                "example": Object {},
              },
              "technologies": Array [
                "react-integration-tester",
              ],
            },
            "options": Object {
              "cwd": "{projectRoot}",
            },
            "outputs": Array [],
          }
        `);
        expect(targets['react-integration-testing--17--prepare']).toMatchInlineSnapshot(`
          Object {
            "cache": true,
            "command": "rit --prepare-only --no-install --project-id ci --react 17 --verbose",
            "dependsOn": Array [],
            "inputs": Array [
              "default",
              "production",
              "^production",
              "{workspaceRoot}/jest.preset.js",
              "{workspaceRoot}/scripts/jest/src/shared.js",
              "{workspaceRoot}/scripts/jest/src/conformance-cache-env.js",
              "{workspaceRoot}/tools/react-integration-tester/**",
            ],
            "metadata": Object {
              "description": "Run react integration tests against React 17",
              "help": Object {
                "command": "yarn run -T rit --help",
                "example": Object {},
              },
              "technologies": Array [
                "react-integration-tester",
              ],
            },
            "options": Object {
              "cwd": "{projectRoot}",
            },
            "outputs": Array [
              "{workspaceRoot}/tmp/rit/react-17/proj-stories-react-17-ci",
            ],
          }
        `);
      });

      it(`should --run type-check within targets for projects with "stories" sibling projects`, async () => {
        await tempFs.createFiles({
          'proj/library/project.json': serializeJson({
            root: 'proj',
            name: 'proj',
            projectType: 'library',
            tags: ['vNext'],
          } satisfies ProjectConfiguration),
          'proj/library/package.json': serializeJson({
            name: '@proj/proj',
            private: true,
          } satisfies Partial<PackageJson>),
          'proj/stories/project.json': serializeJson({
            root: 'proj/stories',
            name: 'proj-stories',
            tags: ['type:stories', 'vNext'],
          } satisfies ProjectConfiguration),
        });

        const results = await createNodesFunction(['proj/library/project.json'], options, context);

        const targets = getTargets(results, 'proj/library')!;

        expect(targets['react-integration-testing--17--type-check']).toMatchInlineSnapshot(`
          Object {
            "cache": true,
            "dependsOn": Array [
              Object {
                "projects": "proj-stories",
                "target": "react-integration-testing--17--type-check",
              },
            ],
            "executor": "nx:noop",
          }
        `);
        expect(targets['react-integration-testing--17--prepare']).toBeUndefined();
      });

      it(`should --run e2e within targets for projects which have cypress config`, async () => {
        await tempFs.createFiles({
          'proj/library/project.json': serializeJson({
            root: 'proj',
            name: 'proj',
            projectType: 'library',
            tags: ['vNext'],
          } satisfies ProjectConfiguration),
          'proj/library/package.json': serializeJson({
            name: '@proj/proj',
            private: true,
          } satisfies Partial<PackageJson>),
          'proj/library/cypress.config.ts': `
           import { baseConfig } from '@proj/cypress';

           export default baseConfig;
          `,
        });

        const results = await createNodesFunction(['proj/library/project.json'], options, context);

        const targets = getTargets(results, 'proj/library')!;

        expect(targets['react-integration-testing--17--e2e'].command).toMatchInlineSnapshot(
          `"rit --project-id ci --react 17 --run e2e --verbose"`,
        );
        expect(targets['react-integration-testing--17--e2e'].dependsOn).toEqual([
          'react-integration-testing--17--prepare',
          { target: 'build', projects: ['scripts-cypress'] },
        ]);
        expect(targets['react-integration-testing--17--e2e'].parallelism).toBe(true);
        expect(targets['react-integration-testing--17--prepare']).toBeDefined();
      });
      it(`should --run test within targets for projects which have jest config`, async () => {
        await tempFs.createFiles({
          'proj/library/project.json': serializeJson({
            root: 'proj',
            name: 'proj',
            projectType: 'library',
            tags: ['vNext'],
          } satisfies ProjectConfiguration),
          'proj/library/package.json': serializeJson({
            name: '@proj/proj',
            private: true,
          } satisfies Partial<PackageJson>),
          'proj/library/jest.config.js': `
            module.exports = {};
          `,
        });

        const results = await createNodesFunction(['proj/library/project.json'], options, context);

        const targets = getTargets(results, 'proj/library')!;

        expect(targets['react-integration-testing--17--test'].command).toMatchInlineSnapshot(
          `"rit --project-id ci --react 17 --run test --verbose"`,
        );
        expect(targets['react-integration-testing--17--test'].dependsOn).toEqual([
          'react-integration-testing--17--prepare',
        ]);
        expect(targets['react-integration-testing--17--prepare']).toBeDefined();
      });
      it(`should propagate explicit test.dependsOn and preserve ^build for v8 RIT test targets`, async () => {
        await tempFs.createFiles({
          'proj-custom/library/project.json': serializeJson({
            root: 'proj-custom/library',
            name: 'proj-custom',
            projectType: 'library',
            tags: ['vNext'],
            targets: {
              test: {
                dependsOn: [{ projects: 'a11y-testing', target: 'build' }],
              },
            },
          } satisfies ProjectConfiguration),
          'proj-custom/library/package.json': serializeJson({
            name: '@proj/proj-custom',
            private: true,
          } satisfies Partial<PackageJson>),
          'proj-custom/library/jest.config.js': `module.exports = {};`,
          'proj-v8/project.json': serializeJson({
            root: 'proj-v8',
            name: 'proj-v8',
            projectType: 'library',
            tags: ['v8'],
          } satisfies ProjectConfiguration),
          'proj-v8/package.json': serializeJson({
            name: '@proj/proj-v8',
            private: true,
          } satisfies Partial<PackageJson>),
          'proj-v8/jest.config.js': `module.exports = {};`,
        });

        const results = await createNodesFunction(
          ['proj-custom/library/project.json', 'proj-v8/project.json'],
          options,
          context,
        );

        expect(getTargets(results, 'proj-custom/library')!['react-integration-testing--17--test'].dependsOn).toEqual([
          'react-integration-testing--17--prepare',
          { projects: 'a11y-testing', target: 'build' },
        ]);
        expect(results[1][1].projects?.['proj-v8']?.targets?.['react-integration-testing--17--test'].dependsOn).toEqual(
          ['react-integration-testing--17--prepare', '^build'],
        );
      });
      it(`should create the targets name based on user provided options `, async () => {
        await tempFs.createFiles({
          'proj/library/project.json': serializeJson({
            root: 'proj',
            name: 'proj',
            projectType: 'library',
            tags: ['vNext'],
          } satisfies ProjectConfiguration),
          'proj/library/package.json': serializeJson({
            name: '@proj/proj',
            private: true,
          } satisfies Partial<PackageJson>),
          'proj/library/jest.config.js': `
            module.exports = {};
          `,
        });

        const results = await createNodesFunction(
          ['proj/library/project.json'],
          { reactIntegrationTesting: { reactVersions: ['17'], targetName: 'rit' } },
          context,
        );

        expect(getTargetsNames(results, 'proj/library')).toEqual(expect.arrayContaining(['rit', 'rit--17--test']));
      });
    });

    it('should prefer rit.config.js when determining available rit run options', async () => {
      await tempFs.createFiles({
        'proj/library/project.json': serializeJson({
          root: 'proj',
          name: 'proj',
          projectType: 'library',
          tags: ['vNext'],
        } satisfies ProjectConfiguration),
        'proj/library/package.json': serializeJson({
          name: '@proj/proj',
          private: true,
        } satisfies Partial<PackageJson>),
        // provide a rit.config.js that points type-check to tsconfig.baz.json
        'proj/library/rit.config.js': `module.exports = {
            react: {
              17: {
                runConfig: {
                  'type-check': { configPath: 'tsconfig.baz.json' }
                }
              },
              18: {
                runConfig: {
                  test: { configPath: 'jest-custom.config.js' }
                }
              }
            }
        }`,
        // create the referenced tsconfig so the logic sees it as present
        'proj/library/cypress.config.ts': 'export default {}',
        'proj/library/tsconfig.baz.json': '{}',
        // also create a jest.config.js to show that rit.config.js takes precedence
        'proj/library/jest-custom.config.js': 'module.exports = {}',
      });

      const results = await createNodesFunction(['proj/library/project.json'], options, context);
      const targets = getTargets(results, 'proj/library')!;

      expect(targets['react-integration-testing--17--e2e']).toBeDefined();
      // Because rit.config.js explicitly references tsconfig.baz.json for type-check
      // the react-integration-testing--17--type-check target should be created.
      expect(targets['react-integration-testing--17--type-check']).toBeDefined();
      // Ensure 'test' is not added because jest.config.js does not exists
      expect(targets['react-integration-testing--17--test']).toBeUndefined();

      expect(targets['react-integration-testing--18--e2e']).toBeDefined();
      // Ensure 'test' is  added because rit.config.js is present and defines  'jest-custom.config.js' which exists
      expect(targets['react-integration-testing--18--test']).toBeDefined();
      // Ensure 'test' is not added because tsconfig.lib.json does not exists
      expect(targets['react-integration-testing--18--type-check']).toBeUndefined();
    });

    it('should create default nodes for v9 library project having stories project sibling', async () => {
      await tempFs.createFiles({
        'proj/library/project.json': serializeJson({
          root: 'proj',
          name: 'proj',
          projectType: 'library',
          tags: ['vNext'],
        } satisfies ProjectConfiguration),
        'proj/library/package.json': serializeJson({
          name: '@proj/proj',
          private: true,
        } satisfies Partial<PackageJson>),
        'proj/stories/project.json': serializeJson({
          root: 'proj/stories',
          name: 'proj-stories',
          tags: ['type:stories', 'vNext'],
        } satisfies ProjectConfiguration),
      });
      const results = await createNodesFunction(['proj/library/project.json'], options, context);

      expect(getTargetsNames(results, 'proj/library')).toEqual([
        'clean',
        'format',
        'type-check',
        'generate-api',
        'build-js',
        'build',
        'storybook',
        'start',
        'react-integration-testing--17--type-check',
        'react-integration-testing--18--type-check',
        'react-integration-testing',
      ]);

      expect(results).toMatchInlineSnapshot(`
        Array [
          Array [
            "proj/library/project.json",
            Object {
              "projects": Object {
                "proj/library": Object {
                  "metadata": Object {
                    "targetGroups": Object {
                      "React Integration Tester": Array [
                        "react-integration-testing--17--type-check",
                        "react-integration-testing--18--type-check",
                        "react-integration-testing",
                      ],
                    },
                  },
                  "targets": Object {
                    "build": Object {
                      "cache": true,
                      "executor": "@fluentui/workspace-plugin:build",
                      "inputs": Array [
                        "{projectRoot}/package.json",
                        "{projectRoot}/.swcrc",
                        "^production",
                        "{projectRoot}/config/api-extractor.json",
                        "{projectRoot}/tsconfig.json",
                        "{projectRoot}/tsconfig.lib.json",
                        "{projectRoot}/src/**/*.{ts,tsx}",
                        "{workspaceRoot}/tsconfig.base.json",
                        "{workspaceRoot}/scripts/api-extractor/api-extractor.*.json",
                        Object {
                          "externalDependencies": Array [
                            "@microsoft/api-extractor",
                            "typescript",
                          ],
                        },
                        Object {
                          "externalDependencies": Array [
                            "@swc/core",
                            "@microsoft/api-extractor",
                            "typescript",
                            "babel-plugin-react-compiler",
                          ],
                        },
                      ],
                      "metadata": Object {
                        "help": Object {
                          "command": "yarn run -T nx run proj:build --help",
                          "example": Object {},
                        },
                        "technologies": Array [
                          "swc",
                          "typescript",
                          "api-extractor",
                        ],
                      },
                      "options": Object {
                        "compileJs": false,
                        "enableGriffelRawStyles": true,
                        "moduleOutput": Array [
                          Object {
                            "module": "es6",
                            "outputPath": "lib",
                          },
                          Object {
                            "module": "commonjs",
                            "outputPath": "lib-commonjs",
                          },
                        ],
                        "outputPathRoot": "{projectRoot}",
                        "sourceRoot": "src",
                      },
                      "outputs": Array [
                        "{projectRoot}/dist/index.d.ts",
                        "{projectRoot}/etc/proj.api.md",
                        "{projectRoot}/dist/**/*.d.cts",
                      ],
                    },
                    "build-js": Object {
                      "cache": true,
                      "dependsOn": Array [
                        "^build-js",
                      ],
                      "executor": "@fluentui/workspace-plugin:build-js",
                      "inputs": Array [
                        "production",
                        "^production",
                        "{projectRoot}/package.json",
                        "{projectRoot}/.swcrc",
                        "{projectRoot}/tsconfig.json",
                        "{projectRoot}/tsconfig.lib.json",
                        "{projectRoot}/src/**/*.{ts,tsx}",
                        "{workspaceRoot}/.babelrc-v9.json",
                        "{workspaceRoot}/scripts/babel/src/preset-v9.js",
                        "{workspaceRoot}/tsconfig.base.json",
                        "{workspaceRoot}/tools/workspace-plugin/src/executors/build/**",
                        Object {
                          "externalDependencies": Array [
                            "@swc/core",
                            "@babel/core",
                            "@babel/preset-typescript",
                            "@griffel/babel-preset",
                            "babel-plugin-module-resolver",
                            "babel-plugin-react-compiler",
                            "swc-plugin-de-indent-template-literal",
                          ],
                        },
                      ],
                      "metadata": Object {
                        "description": "Transpile project JavaScript without running TypeScript declaration emit or API Extractor",
                        "help": Object {
                          "command": "yarn run -T nx run proj:build-js --help",
                          "example": Object {},
                        },
                        "technologies": Array [
                          "swc",
                        ],
                      },
                      "options": Object {
                        "enableGriffelRawStyles": true,
                        "generateApi": false,
                        "moduleOutput": Array [
                          Object {
                            "module": "es6",
                            "outputPath": "lib",
                          },
                          Object {
                            "module": "commonjs",
                            "outputPath": "lib-commonjs",
                          },
                        ],
                        "outputPathRoot": "{projectRoot}",
                        "sourceRoot": "src",
                      },
                      "outputs": Array [
                        "{projectRoot}/lib",
                        "{projectRoot}/lib-commonjs",
                      ],
                    },
                    "clean": Object {
                      "executor": "@fluentui/workspace-plugin:clean",
                    },
                    "format": Object {
                      "cache": true,
                      "command": "prettier --write {projectRoot}",
                      "configurations": Object {
                        "check": Object {
                          "command": "prettier --check {projectRoot}",
                        },
                      },
                      "inputs": Array [
                        "default",
                        "{workspaceRoot}/.prettierignore",
                        "{workspaceRoot}/prettier.config.js",
                        "{workspaceRoot}/prettier.config.json",
                        "{projectRoot}/**",
                      ],
                      "metadata": Object {
                        "description": "Format code with prettier",
                        "help": Object {
                          "command": "yarn run -T prettier --help",
                          "example": Object {},
                        },
                        "technologies": Array [
                          "prettier",
                        ],
                      },
                    },
                    "generate-api": Object {
                      "cache": true,
                      "executor": "@fluentui/workspace-plugin:generate-api",
                      "inputs": Array [
                        "^production",
                        "{projectRoot}/config/api-extractor.json",
                        "{projectRoot}/tsconfig.json",
                        "{projectRoot}/tsconfig.lib.json",
                        "{projectRoot}/src/**/*.{ts,tsx}",
                        "{workspaceRoot}/tsconfig.base.json",
                        "{workspaceRoot}/scripts/api-extractor/api-extractor.*.json",
                        Object {
                          "externalDependencies": Array [
                            "@microsoft/api-extractor",
                            "typescript",
                          ],
                        },
                      ],
                      "metadata": Object {
                        "help": Object {
                          "command": "yarn run -T nx run proj:generate-api --help",
                          "example": Object {},
                        },
                        "technologies": Array [
                          "typescript",
                          "api-extractor",
                        ],
                      },
                      "outputs": Array [
                        "{projectRoot}/dist/index.d.ts",
                        "{projectRoot}/etc/proj.api.md",
                      ],
                    },
                    "react-integration-testing": Object {
                      "cache": true,
                      "dependsOn": Array [
                        Object {
                          "params": "forward",
                          "projects": "proj-stories",
                          "target": "react-integration-testing--17--type-check",
                        },
                        Object {
                          "params": "forward",
                          "projects": "proj-stories",
                          "target": "react-integration-testing--18--type-check",
                        },
                      ],
                      "executor": "nx:noop",
                      "inputs": Array [
                        "default",
                        "production",
                        "^production",
                        "{workspaceRoot}/jest.preset.js",
                        "{workspaceRoot}/scripts/jest/src/shared.js",
                        "{workspaceRoot}/scripts/jest/src/conformance-cache-env.js",
                        "{workspaceRoot}/tools/react-integration-tester/**",
                      ],
                      "metadata": Object {
                        "description": "Run react integration tests against React 17, 18",
                        "help": Object {
                          "command": "yarn run -T rit --help",
                          "example": Object {},
                        },
                        "technologies": Array [
                          "react-integration-tester",
                        ],
                      },
                      "outputs": Array [],
                    },
                    "react-integration-testing--17--type-check": Object {
                      "cache": true,
                      "dependsOn": Array [
                        Object {
                          "projects": "proj-stories",
                          "target": "react-integration-testing--17--type-check",
                        },
                      ],
                      "executor": "nx:noop",
                    },
                    "react-integration-testing--18--type-check": Object {
                      "cache": true,
                      "dependsOn": Array [
                        Object {
                          "projects": "proj-stories",
                          "target": "react-integration-testing--18--type-check",
                        },
                      ],
                      "executor": "nx:noop",
                    },
                    "start": Object {
                      "cache": true,
                      "command": "nx run proj-stories:storybook",
                    },
                    "storybook": Object {
                      "cache": true,
                      "command": "nx run proj-stories:storybook",
                    },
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

    it('should create storybook targets for v9 stories project with .storybook/main.cjs', async () => {
      await tempFs.createFiles({
        'proj/stories/.storybook/main.cjs': '',
        'proj/stories/project.json': serializeJson({
          root: 'proj/stories',
          projectType: 'library',
          tags: ['vNext', 'type:stories'],
        } satisfies ProjectConfiguration),
        'proj/stories/package.json': serializeJson({
          name: '@proj/proj-stories',
          private: true,
        } satisfies Partial<PackageJson>),
      });
      const results = await createNodesFunction(['proj/stories/project.json'], options, context);

      expect(getTargetsNames(results, 'proj/stories')).toEqual(expect.arrayContaining(['storybook', 'start']));
    });

    it('should create default nodes for v9 stories project', async () => {
      await tempFs.createFiles({
        'proj/stories/.storybook/main.js': '',
        'proj/stories/project.json': serializeJson({
          root: 'proj/stories',
          projectType: 'library',
          tags: ['vNext', 'type:stories'],
        } satisfies ProjectConfiguration),
        'proj/stories/package.json': serializeJson({
          name: '@proj/proj-stories',
          private: true,
        } satisfies Partial<PackageJson>),
      });
      const results = await createNodesFunction(['proj/stories/project.json'], options, context);

      expect(getTargetsNames(results, 'proj/stories')).toEqual([
        'clean',
        'format',
        'type-check',
        'storybook',
        'test-ssr',
        'start',
        'react-integration-testing',
      ]);

      const targets = getTargets(results, 'proj/stories');

      expect(targets?.storybook).toMatchInlineSnapshot(`
        Object {
          "cache": true,
          "command": "storybook dev",
          "inputs": Array [
            "production",
            "{workspaceRoot}/.storybook/**",
            "{projectRoot}/.storybook/**",
            Object {
              "externalDependencies": Array [
                "storybook",
              ],
            },
          ],
          "metadata": Object {
            "help": Object {
              "command": "yarn run -T storybook dev --help",
              "example": Object {},
            },
            "technologies": Array [
              "storybook",
            ],
          },
          "options": Object {
            "cwd": "proj/stories",
          },
        }
      `);
      expect(targets?.['test-ssr']).toMatchInlineSnapshot(`
        Object {
          "cache": true,
          "command": "test-ssr \\"./src/**/*.stories.tsx\\"",
          "dependsOn": Array [
            "^build-js",
          ],
          "inputs": Array [
            "default",
            "^production",
          ],
          "metadata": Object {
            "help": Object {
              "command": "yarn run -T test-ssr --help",
              "example": Object {},
            },
            "technologies": Array [
              "test-ssr",
            ],
          },
          "options": Object {
            "cwd": "proj/stories",
          },
        }
      `);
    });

    describe('generate-api target', () => {
      const v9LibFiles = {
        'proj/project.json': serializeJson({
          root: 'proj',
          name: 'proj',
          projectType: 'library',
          tags: ['vNext'],
        } satisfies ProjectConfiguration),
        'proj/package.json': serializeJson({
          name: '@proj/proj',
          private: true,
        } satisfies Partial<PackageJson>),
      };

      async function setupAndGetGenerateApiTarget(extraFiles: Record<string, string> = {}) {
        await tempFs.createFiles({ ...v9LibFiles, ...extraFiles });
        const results = await createNodesFunction(['proj/project.json'], options, context);
        return getTargets(results)?.['generate-api'];
      }

      it('should use default inputs and outputs for a standard v9 library', async () => {
        const target = await setupAndGetGenerateApiTarget();

        expect(target?.inputs).toEqual([
          '^production',
          '{projectRoot}/config/api-extractor.json',
          '{projectRoot}/tsconfig.json',
          '{projectRoot}/tsconfig.lib.json',
          '{projectRoot}/src/**/*.{ts,tsx}',
          '{workspaceRoot}/tsconfig.base.json',
          '{workspaceRoot}/scripts/api-extractor/api-extractor.*.json',
          { externalDependencies: ['@microsoft/api-extractor', 'typescript'] },
        ]);
        expect(target?.outputs).toEqual(['{projectRoot}/dist/index.d.ts', '{projectRoot}/etc/proj.api.md']);
      });

      it('should track the specific extended root tsconfig.base*.json file for generate-api', async () => {
        const target = await setupAndGetGenerateApiTarget({
          'proj/tsconfig.json': serializeJson({ extends: '../tsconfig.base.all.json' }),
          'proj/tsconfig.lib.json': serializeJson({ extends: './tsconfig.json' }),
        });

        expect(target?.inputs).toContain('{workspaceRoot}/tsconfig.base.all.json');
        expect(target?.inputs).not.toContain('{workspaceRoot}/tsconfig.base.json');
      });

      it('should add glob outputs when user configures exportSubpaths on generate-api target', async () => {
        const extraFiles = {
          'proj/project.json': serializeJson({
            root: 'proj',
            name: 'proj',
            projectType: 'library',
            tags: ['vNext'],
            targets: {
              'generate-api': {
                options: {
                  exportSubpaths: true,
                },
              },
            },
          } satisfies ProjectConfiguration),
        };
        await tempFs.createFiles({ ...v9LibFiles, ...extraFiles });
        const results = await createNodesFunction(['proj/project.json'], options, context);
        const targets = getTargets(results);

        const generateApiTarget = targets?.['generate-api'];
        expect(generateApiTarget?.outputs).toEqual(['{projectRoot}/dist/**/*.d.ts', '{projectRoot}/etc/*.api.md']);

        const buildTarget = targets?.build;
        expect(buildTarget?.options?.generateApi).toEqual({ exportSubpaths: true });
        expect(buildTarget?.options?.compileJs).toBe(false);
        expect(buildTarget?.outputs).toEqual([
          '{projectRoot}/dist/**/*.d.ts',
          '{projectRoot}/etc/*.api.md',
          '{projectRoot}/dist/**/*.d.cts',
        ]);
      });

      it('should include *.d.cts outputs for "type": "module" packages and forward declaration assets to build', async () => {
        const declarationAssets = [
          {
            input: '{projectRoot}/src/unstable',
            output: 'dist',
            glob: '*.d.ts__tmpl__',
            substitutions: { __tmpl__: '' },
          },
        ];
        await tempFs.createFiles({
          'proj/project.json': serializeJson({
            root: 'proj',
            name: 'proj',
            projectType: 'library',
            tags: ['vNext'],
            targets: {
              'generate-api': {
                options: {
                  assets: declarationAssets,
                },
              },
            },
          } satisfies ProjectConfiguration),
          'proj/package.json': serializeJson({
            name: '@proj/proj',
            type: 'module',
            private: true,
          } satisfies Partial<PackageJson>),
        });
        const results = await createNodesFunction(['proj/project.json'], options, context);
        const targets = getTargets(results);

        expect(targets?.['generate-api']?.inputs).toEqual(
          expect.arrayContaining(['{projectRoot}/package.json', '{projectRoot}/src/unstable/*.d.ts__tmpl__']),
        );
        expect(targets?.['generate-api']?.outputs).toEqual([
          '{projectRoot}/dist/**/*.d.ts',
          '{projectRoot}/dist/**/*.d.cts',
          '{projectRoot}/etc/*.api.md',
        ]);
        expect(targets?.build?.options?.generateApi).toEqual({ assets: declarationAssets });
      });
    });

    describe('build-js target', () => {
      it('should create a JS-only build-js target without api-extractor inputs or dist declaration outputs', async () => {
        await tempFs.createFiles({
          'proj/project.json': serializeJson({
            root: 'proj',
            name: 'proj',
            projectType: 'library',
            tags: ['vNext'],
            targets: {
              build: {
                options: {
                  assets: [
                    { input: '{projectRoot}/src/unstable', output: 'unstable', glob: '*.json__tmpl__' },
                    { input: '{projectRoot}/src', output: 'dist', glob: 'styles.css' },
                  ],
                },
              },
            },
          } satisfies ProjectConfiguration),
          'proj/package.json': serializeJson({
            name: '@proj/proj',
            private: true,
          } satisfies Partial<PackageJson>),
          'proj/src/unstable/package.json__tmpl__': '{}',
          'proj/src/styles.css': 'body {}',
        });

        const results = await createNodesFunction(['proj/project.json'], options, context);
        const targets = getTargets(results);
        const buildJsTarget = targets?.['build-js'];
        const buildTarget = targets?.build;

        expect(buildJsTarget?.executor).toBe('@fluentui/workspace-plugin:build-js');
        expect(buildJsTarget?.dependsOn).toEqual(['^build-js']);
        expect(buildJsTarget?.options?.generateApi).toBe(false);
        expect(buildJsTarget?.inputs).not.toContain('{projectRoot}/config/api-extractor.json');
        expect(buildJsTarget?.inputs).toEqual(
          expect.arrayContaining(['{projectRoot}/src/unstable/*.json__tmpl__', '{projectRoot}/src/styles.css']),
        );
        expect(buildJsTarget?.outputs).toEqual([
          '{projectRoot}/lib',
          '{projectRoot}/lib-commonjs',
          '{projectRoot}/unstable/package.json__tmpl__',
          '{projectRoot}/dist/styles.css',
        ]);
        expect(buildTarget?.executor).toBe('@fluentui/workspace-plugin:build');
        expect(buildTarget?.options?.compileJs).toBe(false);
        expect(buildTarget?.outputs).toEqual([
          '{projectRoot}/dist/index.d.ts',
          '{projectRoot}/etc/proj.api.md',
          '{projectRoot}/dist/**/*.d.cts',
        ]);
      });

      it('should track both tsconfig.base.json and an extended root tsconfig.base*.json plus workspace asset inputs in build-js', async () => {
        await tempFs.createFiles({
          'proj/project.json': serializeJson({
            root: 'proj',
            name: 'proj',
            projectType: 'library',
            tags: ['vNext'],
            targets: {
              build: {
                options: {
                  assets: [{ input: 'shared/assets', output: 'assets', glob: '*.svg' }],
                },
              },
            },
          } satisfies ProjectConfiguration),
          'proj/package.json': serializeJson({
            name: '@proj/proj',
            private: true,
          } satisfies Partial<PackageJson>),
          'proj/tsconfig.lib.json': serializeJson({ extends: '../../../tsconfig.base.all.json' }),
          'shared/assets/icon.svg': '<svg />',
        });

        const results = await createNodesFunction(['proj/project.json'], options, context);
        const buildJsInputs = getTargets(results)?.['build-js']?.inputs;

        expect(buildJsInputs).toEqual(
          expect.arrayContaining([
            '{workspaceRoot}/shared/assets/*.svg',
            '{workspaceRoot}/tsconfig.base.json',
            '{workspaceRoot}/tsconfig.base.all.json',
          ]),
        );
      });

      it('should resolve workspace-relative generate-api asset inputs and non-dist asset outputs', async () => {
        await tempFs.createFiles({
          'proj/project.json': serializeJson({
            root: 'proj',
            name: 'proj',
            projectType: 'library',
            tags: ['vNext'],
            targets: {
              'generate-api': {
                options: {
                  assets: [
                    'shared/declarations/extra.d.ts',
                    { input: 'shared/templates', output: 'dist', glob: '*.d.ts' },
                    { input: '{projectRoot}/src/types', output: 'dist', glob: '*.d.ts' },
                    { input: '{projectRoot}/src/unstable', output: 'unstable', glob: '*.d.ts' },
                  ],
                },
              },
            },
          } satisfies ProjectConfiguration),
          'proj/package.json': serializeJson({
            name: '@proj/proj',
            private: true,
          } satisfies Partial<PackageJson>),
          'shared/declarations/extra.d.ts': 'export type Extra = string;',
          'shared/templates/sub.d.ts': 'export type Sub = string;',
          'proj/src/types/local.d.ts': 'export type Local = string;',
          'proj/src/unstable/index.d.ts': 'export type Unstable = string;',
        });

        const results = await createNodesFunction(['proj/project.json'], options, context);
        const targets = getTargets(results);
        const generateApiTarget = targets?.['generate-api'];

        expect(generateApiTarget?.inputs).toEqual(
          expect.arrayContaining([
            '{workspaceRoot}/shared/declarations/extra.d.ts',
            '{workspaceRoot}/shared/templates/*.d.ts',
            '{projectRoot}/src/types/*.d.ts',
            '{projectRoot}/src/unstable/*.d.ts',
          ]),
        );
        expect(generateApiTarget?.outputs).toEqual([
          '{projectRoot}/dist/**/*.d.ts',
          '{projectRoot}/etc/*.api.md',
          '{projectRoot}/extra.d.ts',
          '{projectRoot}/unstable/index.d.ts',
        ]);
        expect(targets?.build?.outputs).toEqual([
          '{projectRoot}/dist/**/*.d.ts',
          '{projectRoot}/etc/*.api.md',
          '{projectRoot}/extra.d.ts',
          '{projectRoot}/unstable/index.d.ts',
          '{projectRoot}/dist/**/*.d.cts',
        ]);
      });

      it('should resolve configured asset destination files in build-js outputs without duplicating base outputs', async () => {
        await tempFs.createFiles({
          'proj/project.json': serializeJson({
            root: 'proj',
            name: 'proj',
            projectType: 'library',
            tags: ['vNext'],
            targets: {
              build: {
                options: {
                  assets: [
                    {
                      input: '{projectRoot}/src/unstable',
                      output: './unstable/',
                      glob: '*.json__tmpl__',
                      substitutions: { __tmpl__: '' },
                    },
                    { input: '{projectRoot}/src/jsx', output: 'jsx-runtime', glob: '*' },
                    { input: '{projectRoot}/src/assets', output: 'dist/assets', glob: '*' },
                    { input: '{projectRoot}/src/root-dot', output: '.', glob: '*.txt' },
                    { input: '{projectRoot}/src/root-empty', output: '', glob: '*.txt' },
                    { input: '{projectRoot}/src/root-slash', output: './', glob: '*.txt' },
                    '{projectRoot}/src/manifest.json',
                    '{projectRoot}/src/icons/**/*',
                  ],
                },
              },
            },
          } satisfies ProjectConfiguration),
          'proj/package.json': serializeJson({
            name: '@proj/proj',
            private: true,
          } satisfies Partial<PackageJson>),
          'proj/src/unstable/package.json__tmpl__': '{}',
          'proj/src/jsx/package.json': '{}',
          'proj/src/assets/logo.svg': '<svg />',
          'proj/src/root-dot/notice.txt': 'dot',
          'proj/src/root-empty/license.txt': 'empty',
          'proj/src/root-slash/readme.txt': 'slash',
          'proj/src/manifest.json': '{}',
          'proj/src/icons/nested/star.svg': '<svg />',
        });
        const results = await createNodesFunction(['proj/project.json'], options, context);
        const buildJsTarget = getTargets(results)?.['build-js'];
        const buildTarget = getTargets(results)?.build;

        expect(buildJsTarget?.outputs).toEqual([
          '{projectRoot}/lib',
          '{projectRoot}/lib-commonjs',
          '{projectRoot}/unstable/package.json',
          '{projectRoot}/jsx-runtime/package.json',
          '{projectRoot}/dist/assets/logo.svg',
          '{projectRoot}/notice.txt',
          '{projectRoot}/license.txt',
          '{projectRoot}/readme.txt',
          '{projectRoot}/manifest.json',
          '{projectRoot}/star.svg',
        ]);
        expect(buildTarget?.outputs).toEqual([
          '{projectRoot}/dist/index.d.ts',
          '{projectRoot}/etc/proj.api.md',
          '{projectRoot}/dist/**/*.d.cts',
        ]);
      });

      it('should include ^production and test files in cypress and playwright e2e inputs', async () => {
        await tempFs.createFiles({
          'cy-proj/project.json': serializeJson({
            root: 'cy-proj',
            name: 'cy-proj',
            projectType: 'library',
            tags: ['vNext'],
          } satisfies ProjectConfiguration),
          'cy-proj/package.json': serializeJson({
            name: '@proj/cy-proj',
            private: true,
          } satisfies Partial<PackageJson>),
          'cy-proj/cypress.config.ts': 'export default {};',
          'cy-proj/tsconfig.cy.json': '{}',
          'pw-proj/project.json': serializeJson({
            root: 'pw-proj',
            name: 'pw-proj',
            projectType: 'library',
            tags: ['vNext'],
          } satisfies ProjectConfiguration),
          'pw-proj/package.json': serializeJson({
            name: '@proj/pw-proj',
            private: true,
          } satisfies Partial<PackageJson>),
          'pw-proj/playwright.config.ts': 'export default {};',
          'pw-proj/tsconfig.e2e.json': '{}',
        });

        const cyResults = await createNodesFunction(['cy-proj/project.json'], options, context);
        const pwResults = await createNodesFunction(['pw-proj/project.json'], options, context);

        expect(getTargets(cyResults, 'cy-proj')?.e2e?.inputs).toEqual([
          'default',
          '^production',
          '{projectRoot}/cypress.config.ts',
          { externalDependencies: ['cypress', '@cypress/react'] },
        ]);
        expect(getTargets(pwResults, 'pw-proj')?.e2e?.inputs).toEqual([
          'default',
          '^production',
          '{projectRoot}/playwright.config.ts',
          { externalDependencies: ['@playwright/test'] },
        ]);
      });
    });

    it('should add verify-packaging task only if package is not private', async () => {
      await tempFs.createFiles({
        'proj/project.json': serializeJson({
          root: 'proj',
          projectType: 'library',
          tags: ['vNext'],
        } satisfies ProjectConfiguration),
        'proj/package.json': serializeJson({ name: '@proj/proj' } satisfies Partial<PackageJson>),
      });
      const results = await createNodesFunction(['proj/project.json'], options, context);
      const targets = getTargets(results);

      expect(targets?.['verify-packaging']).toMatchInlineSnapshot(`
        Object {
          "executor": "@fluentui/workspace-plugin:verify-packaging",
        }
      `);
    });

    describe('react library project', () => {
      describe('with react in peerDependencies', () => {
        let targets: ReturnType<typeof getTargets>;
        let metadata: ReturnType<typeof getMetadata>;

        beforeEach(async () => {
          await tempFs.createFiles({
            'proj/library/project.json': serializeJson({
              root: 'proj/library',
              name: 'proj',
              projectType: 'library',
              tags: ['vNext'],
            } satisfies ProjectConfiguration),
            'proj/library/package.json': serializeJson({
              name: '@proj/proj',
              peerDependencies: { react: '>=16' },
            } satisfies Partial<PackageJson>),
          });
          const results = await createNodesFunction(['proj/library/project.json'], options, context);
          targets = getTargets(results, 'proj/library');
          metadata = getMetadata(results, 'proj/library');
        });

        it.each(['react-compiler-analyzer--lint', 'react-compiler-analyzer--analyze'])(
          'should build the workspace analyzer before %s',
          targetName => {
            expect(targets?.[targetName].dependsOn).toEqual([{ target: 'build', projects: 'react-compiler-analyzer' }]);
          },
        );

        it.each(['react-compiler-analyzer--lint', 'react-compiler-analyzer--analyze', 'react-compiler-analyzer'])(
          'should invalidate %s when the workspace analyzer changes',
          targetName => {
            expect(targets?.[targetName].inputs).toEqual(
              expect.arrayContaining([
                '{workspaceRoot}/tools/react-compiler-analyzer/src/**/*',
                '{workspaceRoot}/tools/react-compiler-analyzer/bin/**/*',
                '{workspaceRoot}/tools/react-compiler-analyzer/esbuild.config.mjs',
                '{workspaceRoot}/tools/react-compiler-analyzer/package.json',
                '{workspaceRoot}/tools/react-compiler-analyzer/project.json',
                '{workspaceRoot}/tools/react-compiler-analyzer/rca*.schema.json',
              ]),
            );
          },
        );

        it('should add react-compiler-analyzer target group', async () => {
          expect(targets?.['react-compiler-analyzer--lint']).toMatchInlineSnapshot(`
            Object {
              "cache": true,
              "command": "react-compiler-analyzer lint ./src",
              "dependsOn": Array [
                Object {
                  "projects": "react-compiler-analyzer",
                  "target": "build",
                },
              ],
              "inputs": Array [
                "default",
                "{workspaceRoot}/tools/react-compiler-analyzer/src/**/*",
                "{workspaceRoot}/tools/react-compiler-analyzer/bin/**/*",
                "{workspaceRoot}/tools/react-compiler-analyzer/esbuild.config.mjs",
                "{workspaceRoot}/tools/react-compiler-analyzer/package.json",
                "{workspaceRoot}/tools/react-compiler-analyzer/project.json",
                "{workspaceRoot}/tools/react-compiler-analyzer/rca*.schema.json",
                Object {
                  "externalDependencies": Array [
                    "babel-plugin-react-compiler",
                  ],
                },
              ],
              "metadata": Object {
                "description": "Lint redundant 'use no memo' directives",
                "help": Object {
                  "command": "yarn run -T react-compiler-analyzer lint --help",
                  "example": Object {
                    "options": Object {
                      "fix": true,
                    },
                  },
                },
                "technologies": Array [
                  "react-compiler",
                ],
              },
              "options": Object {
                "cwd": "proj/library",
              },
            }
          `);

          expect(targets?.['react-compiler-analyzer--analyze']).toMatchInlineSnapshot(`
            Object {
              "cache": true,
              "command": "react-compiler-analyzer analyze ./src",
              "dependsOn": Array [
                Object {
                  "projects": "react-compiler-analyzer",
                  "target": "build",
                },
              ],
              "inputs": Array [
                "default",
                "{workspaceRoot}/tools/react-compiler-analyzer/src/**/*",
                "{workspaceRoot}/tools/react-compiler-analyzer/bin/**/*",
                "{workspaceRoot}/tools/react-compiler-analyzer/esbuild.config.mjs",
                "{workspaceRoot}/tools/react-compiler-analyzer/package.json",
                "{workspaceRoot}/tools/react-compiler-analyzer/project.json",
                "{workspaceRoot}/tools/react-compiler-analyzer/rca*.schema.json",
                Object {
                  "externalDependencies": Array [
                    "babel-plugin-react-compiler",
                  ],
                },
              ],
              "metadata": Object {
                "description": "Analyze React Compiler coverage and migration status",
                "help": Object {
                  "command": "yarn run -T react-compiler-analyzer analyze --help",
                  "example": Object {
                    "options": Object {
                      "annotate": true,
                    },
                  },
                },
                "technologies": Array [
                  "react-compiler",
                ],
              },
              "options": Object {
                "cwd": "proj/library",
              },
            }
          `);

          expect(targets?.['react-compiler-analyzer']).toMatchInlineSnapshot(`
            Object {
              "cache": true,
              "dependsOn": Array [
                "react-compiler-analyzer--lint",
              ],
              "executor": "nx:noop",
              "inputs": Array [
                "default",
                "{workspaceRoot}/tools/react-compiler-analyzer/src/**/*",
                "{workspaceRoot}/tools/react-compiler-analyzer/bin/**/*",
                "{workspaceRoot}/tools/react-compiler-analyzer/esbuild.config.mjs",
                "{workspaceRoot}/tools/react-compiler-analyzer/package.json",
                "{workspaceRoot}/tools/react-compiler-analyzer/project.json",
                "{workspaceRoot}/tools/react-compiler-analyzer/rca*.schema.json",
                Object {
                  "externalDependencies": Array [
                    "babel-plugin-react-compiler",
                  ],
                },
              ],
              "metadata": Object {
                "description": "React Compiler analysis (runs lint on CI)",
                "help": Object {
                  "command": "yarn run -T react-compiler-analyzer --help",
                  "example": Object {},
                },
                "technologies": Array [
                  "react-compiler",
                ],
              },
            }
          `);

          expect(metadata?.targetGroups).toMatchInlineSnapshot(`
            Object {
              "React Compiler Analyzer": Array [
                "react-compiler-analyzer--lint",
                "react-compiler-analyzer--analyze",
                "react-compiler-analyzer",
              ],
              "React Integration Tester": Array [
                "react-integration-testing",
              ],
            }
          `);
        });

        it('should not set reactCompiler build option by default', async () => {
          expect(targets?.build.options.reactCompiler).toBeUndefined();
        });
      });

      describe('without react in peerDependencies', () => {
        let targets: ReturnType<typeof getTargets>;

        beforeEach(async () => {
          await tempFs.createFiles({
            'proj/library/project.json': serializeJson({
              root: 'proj/library',
              name: 'proj',
              projectType: 'library',
              tags: ['vNext'],
            } satisfies ProjectConfiguration),
            'proj/library/package.json': serializeJson({
              name: '@proj/proj',
              private: true,
            } satisfies Partial<PackageJson>),
          });
          const results = await createNodesFunction(['proj/library/project.json'], options, context);
          targets = getTargets(results, 'proj/library');
        });

        it('should not add react-compiler-analyzer targets', async () => {
          expect(targets?.['react-compiler-analyzer']).toBeUndefined();
          expect(targets?.['react-compiler-analyzer--lint']).toBeUndefined();
          expect(targets?.['react-compiler-analyzer--analyze']).toBeUndefined();
        });

        it('should not set reactCompiler build option', async () => {
          expect(targets?.build.options.reactCompiler).toBeUndefined();
        });
      });
    });
  });
});

function getTargets(results: CreateNodesResultV2, projRoot = 'proj') {
  return results[0][1].projects?.[projRoot].targets;
}
function getMetadata(results: CreateNodesResultV2, projRoot = 'proj') {
  return results[0][1].projects?.[projRoot].metadata;
}
function getTargetsNames(results: CreateNodesResultV2, projRoot = 'proj'): string[] {
  return Object.keys(getTargets(results, projRoot) ?? {});
}
