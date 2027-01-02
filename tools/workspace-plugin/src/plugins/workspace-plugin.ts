/* eslint-disable @typescript-eslint/no-shadow */

import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import {
  type CreateNodesContextV2,
  type CreateNodesResult,
  type CreateNodesV2,
  type PostTasksExecution,
  type ProjectConfiguration,
  type TargetConfiguration,
  createNodesFromFiles,
  getPackageManagerCommand,
  readJsonFile,
} from '@nx/devkit';
import { type RunCommandsOptions } from 'nx/src/executors/run-commands/run-commands.impl';
import { type Config as JestConfig } from '@jest/types';

import { type PackageJson } from '../types';
import { assetGlobsToFiles } from '../executors/build/lib/assets';
import { type BuildExecutorSchema } from '../executors/build/schema';

import { assertProjectExists, projectConfigGlob, resolveRootTsconfigInput } from './shared';
import { buildCleanTarget } from './clean-plugin';
import { buildFormatTarget } from './format-plugin';
import { buildTypeCheckTarget } from './type-check-plugin';
import { measureStart, measureEnd } from '../utils';

export interface WorkspacePluginOptions {
  testSSR?: TargetPluginOption;
  verifyPackaging?: TargetPluginOption;
  reactIntegrationTesting?: ReactIntegrationTestingTargetPluginOption;
}
interface ReactIntegrationTestingTargetPluginOption extends TargetPluginOption {
  reactVersions?: string[];
}
interface TargetPluginOption {
  targetName?: string;
  /**
   * project names to exclude from adding target
   */
  exclude?: string[];
  /**
   * project names to include for adding target
   */
  include?: string[];
}

/**
 * With `--nxBail`, if the task that failed is running around the same time as another task with
 * very noisy logs, the task failure might get lost in the output. This hook will print a
 * CI error message for each failed task, which will be visible in the CI provider's UI.
 */
export const postTasksExecution: PostTasksExecution<WorkspacePluginOptions> = (_options, context) => {
  const telemetryFile = process.env.FLUENT_NX_TELEMETRY_FILE;
  if (telemetryFile) {
    try {
      const records = Object.values(context.taskResults).map(({ task, status }) => {
        const { startTime = null, endTime = null } = task;
        return JSON.stringify({
          taskId: task.id,
          project: task.target?.project ?? null,
          target: task.target?.target ?? null,
          hash: task.hash ?? null,
          status,
          startTime,
          endTime,
          durationMs: startTime === null || endTime === null ? null : endTime - startTime,
        });
      });
      if (records.length) {
        appendFileSync(telemetryFile, records.join('\n') + '\n');
      }
    } catch {
      // A telemetry write failure must not change task results or suppress CI errors.
    }
  }

  const errorPrefix =
    process.env.GITHUB_ACTIONS === 'true'
      ? '::error::'
      : process.env.TF_BUILD?.toLowerCase() === 'true'
      ? '##vso[task.logissue type=error]'
      : undefined;

  if (!errorPrefix) {
    return;
  }

  for (const result of Object.values(context.taskResults)) {
    if (result.status === 'failure') {
      console.log(`${errorPrefix}Nx task failed: ${result.task.id}`);
    }
  }
};

export const createNodesV2: CreateNodesV2<WorkspacePluginOptions> = [
  projectConfigGlob,
  async (configFiles, options, context) => {
    const pmc = getPackageManagerCommand('yarn');
    const globalConfig: Pick<TaskBuilderConfig, 'pmc'> = {
      pmc: {
        ...pmc,
        // Generated targets use binaries installed in the root workspace.
        exec: 'yarn run -T',
      },
    };

    measureStart('workspace-plugin');
    const nodes = await createNodesFromFiles(
      (configFile, options, context) => {
        return createNodesInternal(configFile, options ?? {}, context, globalConfig);
      },
      configFiles,
      options,
      context,
    );

    measureEnd('workspace-plugin');

    return nodes;
  },
];

// ===================================================================================================================
type NormalizedOptions = ReturnType<typeof normalizeOptions>;

type DeepRequired<T> = {
  [K in keyof T]-?: NonNullable<T[K]> extends object ? DeepRequired<T[K]> : NonNullable<T[K]>;
};

function normalizeOptions(options: WorkspacePluginOptions | undefined): DeepRequired<WorkspacePluginOptions> {
  options ??= {};

  options.testSSR ??= {};
  options.testSSR.targetName ??= 'test-ssr';
  options.testSSR.include ??= [];
  options.testSSR.exclude ??= [];

  options.verifyPackaging ??= {};
  options.verifyPackaging.targetName ??= 'verify-packaging';
  options.verifyPackaging.include ??= [];
  options.verifyPackaging.exclude ??= [];

  options.reactIntegrationTesting ??= {};
  options.reactIntegrationTesting.targetName ??= 'react-integration-testing';
  options.reactIntegrationTesting.include ??= [];
  options.reactIntegrationTesting.exclude ??= [];
  options.reactIntegrationTesting.reactVersions ??= [];

  return options as DeepRequired<WorkspacePluginOptions>;
}

function createNodesInternal(
  configFilePath: string,
  options: WorkspacePluginOptions,
  context: CreateNodesContextV2,
  globalConfig: Pick<TaskBuilderConfig, 'pmc'>,
): CreateNodesResult {
  const projectRoot = dirname(configFilePath);

  if (!assertProjectExists(projectRoot, context)) {
    return {};
  }

  const normalizedOptions = normalizeOptions(options);

  const taskBuilderConfig = getTaskBuilderConfig(projectRoot, globalConfig.pmc);

  const workspaceConfig = buildWorkspaceProjectConfiguration(
    projectRoot,
    normalizedOptions,
    context,
    taskBuilderConfig,
  );
  const ritConfig = buildReactIntegrationTesterProjectConfiguration(
    projectRoot,
    normalizedOptions,
    context,
    taskBuilderConfig,
  );

  const isV9StoriesProject =
    taskBuilderConfig.tags.includes('vNext') && taskBuilderConfig.tags.includes('type:stories');

  return {
    projects: {
      [projectRoot]: {
        targets: { ...workspaceConfig.targets, ...ritConfig.targets },
        ...(isV9StoriesProject
          ? {
              namedInputs: {
                lintExtra: [
                  '{workspaceRoot}/packages/react-components/react-components/package.json',
                  '{workspaceRoot}/packages/react-components/react-components/src/unstable/index.ts',
                ],
              },
            }
          : null),
        metadata: {
          ...workspaceConfig.metadata,
          ...ritConfig.metadata,
          targetGroups: {
            ...workspaceConfig.metadata?.targetGroups,
            ...ritConfig.metadata?.targetGroups,
          },
        },
      },
    },
  };
}

interface TaskBuilderConfig {
  projectJSON: ProjectConfiguration;
  packageJSON: PackageJson;
  pmc: ReturnType<typeof getPackageManagerCommand>;
  tags: string[];
}

type WorkspaceTargets = Pick<ProjectConfiguration, 'targets' | 'metadata'>;

function getTaskBuilderConfig(projectRoot: string, pmc: TaskBuilderConfig['pmc']): TaskBuilderConfig {
  const projectJSON: ProjectConfiguration = readJsonFile(join(projectRoot, 'project.json'));
  const packageJSON: PackageJson = readJsonFile(join(projectRoot, 'package.json'));

  const tags = projectJSON.tags ?? [];
  const config = { projectJSON, packageJSON, pmc, tags };
  return config;
}

function buildWorkspaceProjectConfiguration(
  projectRoot: string,
  options: NormalizedOptions,
  context: CreateNodesContextV2,
  config: TaskBuilderConfig,
): WorkspaceTargets {
  const targets: Record<string, TargetConfiguration> = {};

  targets.clean = buildCleanTarget({}, context, config);
  targets.format = buildFormatTarget({}, context, config);
  targets['type-check'] = buildTypeCheckTarget({}, context, config, projectRoot);

  const lintTarget = buildLintTarget(projectRoot, config);
  if (lintTarget) {
    targets.lint = lintTarget;
  }

  const testTarget = buildTestTarget(projectRoot, options, context, config);
  if (testTarget) {
    targets.test = testTarget;
  }

  const storybookTarget = buildStorybookTarget(projectRoot, options, context, config);
  if (storybookTarget) {
    targets.storybook = storybookTarget;
  }

  const bundleSizeTarget = buildBundleSizeTarget(projectRoot, options, context, config);
  if (bundleSizeTarget) {
    targets['bundle-size'] = bundleSizeTarget;
  }

  const verifyBundleIsolationTarget = buildVerifyBundleIsolationTarget(projectRoot, options, context, config);
  if (verifyBundleIsolationTarget) {
    targets['verify-bundle-isolation'] = verifyBundleIsolationTarget;
  }

  // react v9 lib
  if (config.projectJSON.projectType === 'library' && config.tags.includes('vNext')) {
    // *-stories projects
    if (config.tags.includes('type:stories')) {
      const testSsrTarget = buildTestSsrTarget(projectRoot, options, context, config);
      if (testSsrTarget) {
        targets[options.testSSR.targetName] = testSsrTarget;
      }

      if (storybookTarget) {
        targets.start = { command: `nx run ${config.projectJSON.name}:storybook`, cache: true };
      }

      return { targets };
    }

    // library

    targets['generate-api'] = buildGenerateApiTarget(projectRoot, context.workspaceRoot, config);

    const {
      exportSubpaths: userExportSubpaths,
      hasExportSubpaths: userEnabledExportSubpaths,
      assets: userGenerateApiAssets,
      hasAssets: userHasGenerateApiAssets,
    } = resolveGenerateApiOptions(config);

    const buildOptions = config.projectJSON.targets?.build?.options as Partial<BuildExecutorSchema> | undefined;
    const jsAssets = buildOptions?.assets;

    const moduleOutput = [
      { module: 'es6', outputPath: 'lib' },
      { module: 'commonjs', outputPath: 'lib-commonjs' },
      config.tags.includes('ships-amd') ? { module: 'amd', outputPath: 'lib-amd' } : null,
    ].filter(Boolean) as BuildExecutorSchema['moduleOutput'];

    const generateApiBuildOption =
      userEnabledExportSubpaths || userHasGenerateApiAssets
        ? {
            ...(userEnabledExportSubpaths ? { exportSubpaths: userExportSubpaths } : null),
            ...(userHasGenerateApiAssets ? { assets: userGenerateApiAssets } : null),
          }
        : null;

    const isReactProject = Boolean(config.packageJSON.peerDependencies?.react);

    const jsBaseOutputs = [
      `{projectRoot}/lib`,
      `{projectRoot}/lib-commonjs`,
      config.tags.includes('ships-amd') ? `{projectRoot}/lib-amd` : null,
    ].filter(Boolean) as string[];

    const jsAssetOutputs = resolveAssetOutputGlobs(
      jsAssets,
      buildOptions?.outputPathRoot,
      projectRoot,
      context.workspaceRoot,
      jsBaseOutputs,
    );

    const rootTsconfigInput = resolveRootTsconfigInput(projectRoot, context.workspaceRoot);
    const buildJsTsconfigInputs =
      rootTsconfigInput === '{workspaceRoot}/tsconfig.base.json'
        ? ['{workspaceRoot}/tsconfig.base.json']
        : ['{workspaceRoot}/tsconfig.base.json', rootTsconfigInput];

    targets['build-js'] = {
      cache: true,
      dependsOn: ['^build-js'],
      executor: '@fluentui/workspace-plugin:build-js',
      options: {
        sourceRoot: 'src',
        outputPathRoot: `{projectRoot}`,
        moduleOutput,
        enableGriffelRawStyles: buildOptions?.enableGriffelRawStyles ?? true,
        ...(buildOptions?.reactCompiler !== undefined ? { reactCompiler: buildOptions.reactCompiler } : null),
        ...(buildOptions?.__esmFirst !== undefined ? { __esmFirst: buildOptions.__esmFirst } : null),
        ...(jsAssets?.length ? { assets: jsAssets } : null),
        generateApi: false,
      } satisfies BuildExecutorSchema,
      inputs: [
        'production',
        '^production',
        '{projectRoot}/package.json',
        '{projectRoot}/.swcrc',
        '{projectRoot}/tsconfig.json',
        '{projectRoot}/tsconfig.lib.json',
        '{projectRoot}/src/**/*.{ts,tsx}',
        ...resolveAssetInputGlobs(jsAssets),
        '{workspaceRoot}/.babelrc-v9.json',
        '{workspaceRoot}/scripts/babel/src/preset-v9.js',
        ...buildJsTsconfigInputs,
        '{workspaceRoot}/tools/workspace-plugin/src/executors/build/**',
        {
          externalDependencies: [
            '@swc/core',
            '@babel/core',
            '@babel/preset-typescript',
            '@griffel/babel-preset',
            'babel-plugin-module-resolver',
            'babel-plugin-react-compiler',
            'swc-plugin-de-indent-template-literal',
          ],
        },
      ],
      outputs: [...jsBaseOutputs, ...jsAssetOutputs],
      metadata: {
        description: 'Transpile project JavaScript without running TypeScript declaration emit or API Extractor',
        technologies: ['swc'],
        help: {
          command: `${config.pmc.exec} nx run ${config.projectJSON.name}:build-js --help`,
          example: {},
        },
      },
    };

    targets.build = {
      cache: true,
      executor: '@fluentui/workspace-plugin:build',
      options: {
        sourceRoot: 'src',
        outputPathRoot: `{projectRoot}`,
        moduleOutput,
        enableGriffelRawStyles: true,
        compileJs: false,
        ...(generateApiBuildOption ? { generateApi: generateApiBuildOption } : null),
        // NOTE: assets should be set per project needs
        // assets: [],
      } satisfies BuildExecutorSchema,

      // NOTE:
      //  https://nx.dev/recipes/running-tasks/configure-inputs#workspace-level-inputs
      //  these are overridden with anything that exists in nx.json#targetDefaults#build#input
      inputs: [
        '{projectRoot}/package.json',
        '{projectRoot}/.swcrc',
        ...targets['generate-api'].inputs!.filter(input => input !== '{projectRoot}/package.json'),
        {
          externalDependencies: ['@swc/core', '@microsoft/api-extractor', 'typescript', 'babel-plugin-react-compiler'],
        },
      ],
      outputs: targets['generate-api'].outputs!.some(output => output.endsWith('.d.cts'))
        ? [...targets['generate-api'].outputs!]
        : [...targets['generate-api'].outputs!, '{projectRoot}/dist/**/*.d.cts'],
      metadata: {
        technologies: ['swc', 'typescript', 'api-extractor'],
        help: {
          command: `${config.pmc.exec} nx run ${config.projectJSON.name}:build --help`,
          example: {},
        },
      },
    };

    if (existsSync(join(projectRoot, '../stories/project.json'))) {
      const storybookTarget = { command: `nx run ${config.projectJSON.name}-stories:storybook`, cache: true };

      targets.storybook = storybookTarget;
      targets.start = storybookTarget;
    }

    const e2eTarget = buildE2eTarget(projectRoot, options, context, config);
    if (e2eTarget) {
      targets.e2e = e2eTarget;
    }

    const verifyPackagingTarget = buildVerifyPackagingTarget(projectRoot, options, context, config);
    if (verifyPackagingTarget) {
      targets[options.verifyPackaging.targetName] = verifyPackagingTarget;
    }

    const attwTarget = buildAttwTarget(projectRoot, config);
    if (attwTarget) {
      targets.attw = attwTarget;
    }

    let metadata: WorkspaceTargets['metadata'];

    if (isReactProject) {
      const rcaConfig = buildReactCompilerAnalyzerTargets(projectRoot, options, context, config);
      Object.assign(targets, rcaConfig.targets);
      metadata = rcaConfig.metadata;
    }

    return { targets, metadata };
  }

  return { targets };
}

function buildReactCompilerAnalyzerTargets(
  projectRoot: string,
  options: Required<WorkspacePluginOptions>,
  context: CreateNodesContextV2,
  config: TaskBuilderConfig,
): WorkspaceTargets {
  const targets: Record<string, TargetConfiguration> = {};
  const groupName = 'React Compiler Analyzer';
  const metadata = { targetGroups: { [groupName]: [] as string[] } };

  const inputs = [
    'default',
    '{workspaceRoot}/tools/react-compiler-analyzer/src/**/*',
    '{workspaceRoot}/tools/react-compiler-analyzer/bin/**/*',
    '{workspaceRoot}/tools/react-compiler-analyzer/esbuild.config.mjs',
    '{workspaceRoot}/tools/react-compiler-analyzer/package.json',
    '{workspaceRoot}/tools/react-compiler-analyzer/project.json',
    '{workspaceRoot}/tools/react-compiler-analyzer/rca*.schema.json',
    { externalDependencies: ['babel-plugin-react-compiler'] },
  ];
  const dependsOn = [{ target: 'build', projects: 'react-compiler-analyzer' }];

  targets['react-compiler-analyzer--lint'] = {
    command: `react-compiler-analyzer lint ./src`,
    options: { cwd: projectRoot },
    dependsOn,
    cache: true,
    inputs,
    metadata: {
      technologies: ['react-compiler'],
      description: "Lint redundant 'use no memo' directives",
      help: {
        command: `${config.pmc.exec} react-compiler-analyzer lint --help`,
        example: {
          options: {
            fix: true,
          },
        },
      },
    },
  };

  targets['react-compiler-analyzer--analyze'] = {
    command: `react-compiler-analyzer analyze ./src`,
    options: { cwd: projectRoot },
    dependsOn,
    cache: true,
    inputs,
    metadata: {
      technologies: ['react-compiler'],
      description: 'Analyze React Compiler coverage and migration status',
      help: {
        command: `${config.pmc.exec} react-compiler-analyzer analyze --help`,
        example: {
          options: {
            annotate: true,
          },
        },
      },
    },
  };

  targets['react-compiler-analyzer'] = {
    executor: 'nx:noop',
    cache: true,
    dependsOn: ['react-compiler-analyzer--lint'],
    inputs,
    metadata: {
      technologies: ['react-compiler'],
      description: 'React Compiler analysis (runs lint on CI)',
      help: {
        command: `${config.pmc.exec} react-compiler-analyzer --help`,
        example: {},
      },
    },
  };

  metadata.targetGroups[groupName].push(...Object.keys(targets));

  return { targets, metadata };
}

function expandAssetPathTokens(value: string, projectRoot: string): string {
  return value.replace(/\{projectRoot\}/g, projectRoot).replace(/\{workspaceRoot\}\/?/g, '');
}

function resolveAssetOutputGlobs(
  assets: BuildExecutorSchema['assets'] | undefined,
  outputPathRoot: string | undefined,
  projectRoot: string,
  workspaceRoot: string,
  existingOutputs: string[],
): string[] {
  if (!assets?.length) {
    return [];
  }

  const resolvedOutDir = expandAssetPathTokens(outputPathRoot ?? '{projectRoot}', projectRoot);
  const expandedAssets = assets.map(asset => {
    if (typeof asset === 'string') {
      return expandAssetPathTokens(asset, projectRoot);
    }

    return {
      ...asset,
      input: expandAssetPathTokens(asset.input, projectRoot),
      output: expandAssetPathTokens(asset.output, projectRoot),
    };
  });

  const absoluteProjectRoot = join(workspaceRoot, projectRoot);
  const seen = new Set(existingOutputs);
  const resolved: string[] = [];

  for (const file of assetGlobsToFiles(expandedAssets, workspaceRoot, resolvedOutDir)) {
    const relativeToProject = relative(absoluteProjectRoot, file.output).replace(/\\/g, '/');
    const outputPath =
      relativeToProject && !relativeToProject.startsWith('..') && !isAbsolute(relativeToProject)
        ? `{projectRoot}/${relativeToProject}`
        : `{workspaceRoot}/${relative(workspaceRoot, file.output).replace(/\\/g, '/')}`;

    const alreadyCovered =
      seen.has(outputPath) || existingOutputs.some(existing => outputPath.startsWith(`${existing}/`));
    if (!alreadyCovered) {
      seen.add(outputPath);
      resolved.push(outputPath);
    }
  }

  return resolved;
}

function resolveGenerateApiOptions(config: TaskBuilderConfig): {
  exportSubpaths: boolean | { apiReport?: boolean };
  hasExportSubpaths: boolean;
  assets: BuildExecutorSchema['assets'];
  hasAssets: boolean;
} {
  const generateApiOptions = config.projectJSON.targets?.['generate-api']?.options;
  const exportSubpaths = generateApiOptions?.exportSubpaths;
  const hasExportSubpaths = exportSubpaths === true || (typeof exportSubpaths === 'object' && exportSubpaths !== null);
  const assets = generateApiOptions?.assets as BuildExecutorSchema['assets'] | undefined;
  const hasAssets = Array.isArray(assets) && assets.length > 0;
  return { exportSubpaths, hasExportSubpaths, assets, hasAssets };
}

function resolveAssetInputGlobs(assets: BuildExecutorSchema['assets']): string[] {
  if (!assets?.length) {
    return [];
  }

  const inputs = new Set<string>();
  for (const asset of assets) {
    if (typeof asset === 'string') {
      inputs.add(
        asset.startsWith('{projectRoot}') || asset.startsWith('{workspaceRoot}')
          ? asset
          : `{workspaceRoot}/${asset.replace(/^\/+/, '')}`,
      );
      continue;
    }

    const normalizedIn = asset.input.replace(/\/+$/, '');
    const prefixedIn =
      normalizedIn.startsWith('{projectRoot}') || normalizedIn.startsWith('{workspaceRoot}')
        ? normalizedIn
        : `{workspaceRoot}/${normalizedIn.replace(/^\/+/, '')}`;
    inputs.add(`${prefixedIn}/${asset.glob}`);
  }

  return [...inputs];
}

function buildGenerateApiTarget(
  projectRoot: string,
  workspaceRoot: string,
  config: TaskBuilderConfig,
): TargetConfiguration {
  const { hasExportSubpaths, assets, hasAssets } = resolveGenerateApiOptions(config);
  const isEsmPackage = config.packageJSON.type === 'module';
  const hasBroadDistOutputs = hasExportSubpaths || hasAssets;
  const rootTsconfigInput = resolveRootTsconfigInput(projectRoot, workspaceRoot);

  const baseOutputs = hasBroadDistOutputs
    ? [
        '{projectRoot}/dist/**/*.d.ts',
        ...(isEsmPackage ? ['{projectRoot}/dist/**/*.d.cts'] : []),
        '{projectRoot}/etc/*.api.md',
      ]
    : [
        `{projectRoot}/dist/index.d.ts`,
        ...(isEsmPackage ? ['{projectRoot}/dist/index.d.cts'] : []),
        `{projectRoot}/etc/${config.projectJSON.name}.api.md`,
      ];

  const assetOutputs = resolveAssetOutputGlobs(assets, undefined, projectRoot, workspaceRoot, baseOutputs).filter(
    output =>
      !(
        hasBroadDistOutputs &&
        output.startsWith('{projectRoot}/dist/') &&
        (output.endsWith('.d.ts') || (isEsmPackage && output.endsWith('.d.cts')))
      ),
  );

  return {
    cache: true,
    executor: '@fluentui/workspace-plugin:generate-api',
    inputs: [
      '^production',
      ...(hasBroadDistOutputs || isEsmPackage ? ['{projectRoot}/package.json'] : []),
      '{projectRoot}/config/api-extractor.json',
      '{projectRoot}/tsconfig.json',
      '{projectRoot}/tsconfig.lib.json',
      '{projectRoot}/src/**/*.{ts,tsx}',
      ...resolveAssetInputGlobs(assets),
      rootTsconfigInput,
      // trigger affected or cache invalidation on generate-api target if scripts-api-extractor changed
      '{workspaceRoot}/scripts/api-extractor/api-extractor.*.json',
      { externalDependencies: ['@microsoft/api-extractor', 'typescript'] },
    ],
    // When exportSubpaths or declaration assets are enabled, use broad globs for dist outputs
    // and include any declaration asset destinations resolved outside dist.
    outputs: [...baseOutputs, ...assetOutputs],
    metadata: {
      technologies: ['typescript', 'api-extractor'],
      help: {
        command: `${config.pmc.exec} nx run ${config.projectJSON.name}:generate-api --help`,
        example: {},
      },
    },
  };
}

function buildTestTarget(
  projectRoot: string,
  options: Required<WorkspacePluginOptions>,
  context: CreateNodesContextV2,
  config: TaskBuilderConfig,
): TargetConfiguration<JestConfig.InitialOptions & Pick<RunCommandsOptions, 'cwd'>> | null {
  if (
    !existsSync(join(projectRoot, 'jest.config.js')) &&
    !existsSync(join(projectRoot, 'jest.config.cjs')) &&
    !existsSync(join(projectRoot, 'jest.config.ts'))
  ) {
    return null;
  }

  return {
    command: `jest`,
    options: { cwd: projectRoot, passWithNoTests: true },
    cache: true,
    inputs: [
      'default',
      '^production',
      '{workspaceRoot}/jest.preset.js',
      '{workspaceRoot}/scripts/jest/src/shared.js',
      '{workspaceRoot}/scripts/jest/src/conformance-cache-env.js',
      { externalDependencies: ['jest'] },
    ],
    outputs: ['{projectRoot}/coverage'],
    metadata: {
      technologies: ['jest'],
      description: 'Run Jest Tests',
      help: {
        command: `${config.pmc.exec} jest --help`,
        example: {
          options: {
            coverage: true,
          },
        },
      },
    },
  };
}

function buildAttwTarget(projectRoot: string, config: TaskBuilderConfig): TargetConfiguration | null {
  if (config.packageJSON.private || !config.packageJSON.exports) {
    return null;
  }

  // CommonJS-first packages always report `CJS default export` interop findings under the node16
  // profile - inherent to their shape rather than export map defects, so gating them stays red forever
  if (config.packageJSON.type !== 'module') {
    return null;
  }

  return {
    executor: 'nx:run-commands',
    cache: true,
    dependsOn: ['build'],
    options: {
      cwd: projectRoot,
      command: `attw --pack --profile node16`,
    },
    inputs: ['default', '^production', { externalDependencies: ['@arethetypeswrong/cli'] }],
    metadata: {
      description: 'Validate package types & export map with @arethetypeswrong/cli',
      technologies: ['typescript'],
    },
  };
}

function buildLintTarget(projectRoot: string, config: TaskBuilderConfig): TargetConfiguration | null {
  const eslintConfigFile = ['eslint.config.js', 'eslint.config.cjs', 'eslint.config.mjs']
    .map(name => join(projectRoot, name))
    .find(filePath => existsSync(filePath));

  if (!eslintConfigFile) {
    return null;
  }

  const normalizedRoot = projectRoot.replace(/\\/g, '/');
  const isV9StoriesProject = config.tags.includes('vNext') && config.tags.includes('type:stories');
  const isBatchableV9Package =
    config.tags.includes('vNext') &&
    normalizedRoot.startsWith('packages/react-components/') &&
    existsSync(join(projectRoot, 'src')) &&
    !readFileSync(eslintConfigFile, 'utf8').includes('packageDir');

  const inputs = [
    'default',
    '^production',
    '^packageJson',
    '{projectRoot}/eslint.config.{js,cjs,mjs}',
    '{workspaceRoot}/eslint.config.{js,cjs,mjs}',
    '{workspaceRoot}/packages/eslint-plugin/src/**/*.js',
    '{workspaceRoot}/package.json',
    ...(isV9StoriesProject
      ? [
          '{workspaceRoot}/packages/react-components/react-components/package.json',
          '{workspaceRoot}/packages/react-components/react-components/src/unstable/index.ts',
        ]
      : []),
    '{workspaceRoot}/tools/workspace-plugin/src/plugins/workspace-manifest-index.js',
    { runtime: 'node ./tools/workspace-plugin/src/plugins/workspace-manifest-index.js' },
    { externalDependencies: ['eslint', 'eslint-plugin-import', 'minimatch'] },
  ];

  const metadata = {
    description: 'Runs ESLint on project',
    technologies: ['eslint'],
    help: {
      command: `${config.pmc.exec} eslint --help`,
      example: {
        options: {
          'max-warnings': 0,
        },
      },
    },
  };

  const lintOutputs = ['{options.outputFile}', '{projectRoot}/{options.outputFile}'];

  if (isBatchableV9Package) {
    return {
      executor: '@fluentui/workspace-plugin:lint',
      cache: true,
      options: { lintTargets: ['src'] },
      inputs: [
        ...inputs,
        '{workspaceRoot}/tools/workspace-plugin/src/executors/lint/**',
        '{workspaceRoot}/tools/workspace-plugin/executors.json',
      ],
      outputs: lintOutputs,
      metadata,
    };
  }

  return {
    executor: 'nx:run-commands',
    cache: true,
    options: { cwd: projectRoot, command: `eslint src` },
    inputs,
    outputs: lintOutputs,
    metadata,
  };
}

function buildVerifyPackagingTarget(
  projectRoot: string,
  options: NormalizedOptions,
  context: CreateNodesContextV2,
  config: TaskBuilderConfig,
): TargetConfiguration | null {
  if (options.verifyPackaging.include.length && !options.verifyPackaging.include.includes(config.projectJSON.name!)) {
    return null;
  }
  if (options.verifyPackaging.exclude.length && options.verifyPackaging.exclude.includes(config.projectJSON.name!)) {
    return null;
  }

  if (config.packageJSON.private) {
    return null;
  }

  return {
    executor: '@fluentui/workspace-plugin:verify-packaging',
  };
}

function buildBundleSizeTarget(
  projectRoot: string,
  options: Required<WorkspacePluginOptions>,
  context: CreateNodesContextV2,
  config: TaskBuilderConfig,
): TargetConfiguration | null {
  const hasMonosize =
    existsSync(join(projectRoot, 'bundle-size')) || existsSync(join(projectRoot, 'monosize.config.mjs'));

  if (!hasMonosize) {
    return null;
  }

  return {
    cache: true,
    command: `monosize measure`,
    options: { cwd: projectRoot },
    inputs: [
      '^production',
      { dependentTasksOutputFiles: '**/*', transitive: true },
      `{workspaceRoot}/monosize.config.mjs`,
      `{projectRoot}/monosize.config.mjs`,
      `{projectRoot}/package.json`,
      `{projectRoot}/bundle-size`,
      `{projectRoot}/src/**/*.{ts,tsx}`,
      { externalDependencies: ['monosize', 'monosize-bundler-webpack'] },
    ],
    outputs: ['{projectRoot}/dist/bundle-size'],
    metadata: {
      technologies: ['monosize'],
      help: {
        command: `${config.pmc.exec} monosize measure --help`,
        example: {},
      },
    },
  };
}

function buildVerifyBundleIsolationTarget(
  projectRoot: string,
  _options: Required<WorkspacePluginOptions>,
  _context: CreateNodesContextV2,
  _config: TaskBuilderConfig,
): TargetConfiguration | null {
  if (!existsSync(join(projectRoot, 'bundle-isolation.config.json'))) {
    return null;
  }

  return {
    cache: true,
    // Must bundle built output - resolving to sources makes the verdict meaningless, and the tool errors on it.
    dependsOn: ['build-js', '^build-js'],
    command: `verify-bundle-isolation`,
    options: { cwd: projectRoot },
    inputs: [
      'default',
      '^default',
      { dependentTasksOutputFiles: '**/*', transitive: true },
      // Also what makes `nx affected` select consumers when the checker itself changes.
      '{workspaceRoot}/tools/verify-bundle-isolation/**',
      { externalDependencies: ['ajv', 'webpack'] },
    ],
    outputs: ['{projectRoot}/dist/bundle-isolation'],
    metadata: {
      technologies: ['webpack'],
      description: 'Assert entry points do not bundle runtimes the package is meant to stay free of',
    },
  };
}

function buildE2eTarget(
  projectRoot: string,
  options: Required<WorkspacePluginOptions>,
  context: CreateNodesContextV2,
  config: TaskBuilderConfig,
): TargetConfiguration | null {
  const hasCypress =
    existsSync(join(projectRoot, 'cypress.config.ts')) && existsSync(join(projectRoot, 'tsconfig.cy.json'));
  const hasPlaywright =
    existsSync(join(projectRoot, 'playwright.config.ts')) &&
    (existsSync(join(projectRoot, 'tsconfig.e2e.json')) ||
      // web-components uses playwright only for all kinds of testing
      existsSync(join(projectRoot, 'tsconfig.spec.json')));

  if (hasCypress) {
    return {
      command: `cypress run --component`,
      options: { cwd: projectRoot },
      configurations: {
        local: {
          command: `cypress open --component`,
        },
      },
      inputs: [
        'default',
        '^production',
        '{projectRoot}/cypress.config.ts',
        { externalDependencies: ['cypress', '@cypress/react'] },
      ],
      metadata: {
        technologies: ['cypress'],
        help: {
          command: `${config.pmc.exec} cypress run --help`,
          example: {},
        },
      },
    };
  }

  if (hasPlaywright) {
    const [major, minor, _patch] = process.versions.node.split('.').map(n => parseInt(n, 10));
    let env = {};
    if (major > 22 || (major === 22 && minor >= 18)) {
      env = { NODE_OPTIONS: '--no-experimental-strip-types' };
    }
    return {
      command: `playwright test`,
      options: { cwd: projectRoot, env },
      configurations: {
        local: {
          command: `playwright test --ui`,
          options: { env },
        },
      },
      inputs: [
        'default',
        '^production',
        '{projectRoot}/playwright.config.ts',
        { externalDependencies: ['@playwright/test'] },
      ],
      metadata: {
        technologies: ['playwright'],
        help: {
          command: `${config.pmc.exec} playwright test --help`,
          example: {},
        },
      },
    };
  }

  return null;
}

function buildTestSsrTarget(
  projectRoot: string,
  options: NormalizedOptions,
  context: CreateNodesContextV2,
  config: TaskBuilderConfig,
): TargetConfiguration | null {
  if (options.testSSR.include.length && !options.testSSR.include.includes(config.projectJSON.name!)) {
    return null;
  }
  if (options.testSSR.exclude.length && options.testSSR.exclude.includes(config.projectJSON.name!)) {
    return null;
  }

  return {
    cache: true,
    dependsOn: ['^build-js'],
    inputs: ['default', '^production'],
    command: `test-ssr "./src/**/*.stories.tsx"`,
    options: { cwd: projectRoot },
    metadata: {
      technologies: ['test-ssr'],
      help: {
        command: `${config.pmc.exec} test-ssr --help`,
        example: {},
      },
    },
  };
}

function buildStorybookTarget(
  projectRoot: string,
  options: NormalizedOptions,
  context: CreateNodesContextV2,
  config: TaskBuilderConfig,
): TargetConfiguration | null {
  const hasStorybookMain = ['.storybook/main.js', '.storybook/main.cjs'].some(file =>
    existsSync(join(projectRoot, file)),
  );
  if (!hasStorybookMain) {
    return null;
  }

  return {
    command: `storybook dev`,
    cache: true,
    inputs: [
      'production',
      '{workspaceRoot}/.storybook/**',
      '{projectRoot}/.storybook/**',
      { externalDependencies: ['storybook'] },
    ],
    options: { cwd: projectRoot },
    metadata: {
      technologies: ['storybook'],
      help: {
        command: `${config.pmc.exec} storybook dev --help`,
        example: {},
      },
    },
  };
}

type ReactIntegrationTesterTargets = Pick<ProjectConfiguration, 'targets' | 'metadata'>;
function buildReactIntegrationTesterProjectConfiguration(
  projectRoot: string,
  options: NormalizedOptions,
  context: CreateNodesContextV2,
  config: TaskBuilderConfig,
): ReactIntegrationTesterTargets {
  if (
    options.reactIntegrationTesting.include.length &&
    !options.reactIntegrationTesting.include.includes(config.projectJSON.name!)
  ) {
    return {};
  }
  if (
    options.reactIntegrationTesting.exclude.length &&
    options.reactIntegrationTesting.exclude.includes(config.projectJSON.name!)
  ) {
    return {};
  }

  // react v9: apply to libraries and stories projects
  const isv8Lib = config.tags.includes('v8');
  const isv9Lib = config.tags.includes('vNext');
  const isV9StoriesProject = isv9Lib && config.tags.includes('type:stories');
  const isTool = config.tags.includes('tools');

  if (isTool || !(isv9Lib || isV9StoriesProject || isv8Lib)) {
    return {};
  }

  const storiesAdjacentLibraryPath = resolve(projectRoot, '../library/project.json');
  const isStorybookAdjacentProject = isV9StoriesProject && existsSync(storiesAdjacentLibraryPath);
  const isLibraryWithStorybookAdjacentProject =
    basename(projectRoot) === 'library' && existsSync(resolve(projectRoot, '../stories/project.json'));

  const reactVersions = options.reactIntegrationTesting.reactVersions;
  if (reactVersions.length === 0) {
    console.info('No React versions specified for integration testing! -> No targets created');
    return {};
  }

  // rit is provided by @fluentui/react-integration-tester in root node_modules/.bin,
  // which nx:run-commands adds to PATH via npm-run-path.
  const ritBin = 'rit';
  const ritHelpBin = `${config.pmc.exec} rit`;

  const targets: Record<string, TargetConfiguration> = {};
  const inputs = [
    'default',
    'production',
    '^production',
    '{workspaceRoot}/jest.preset.js',
    '{workspaceRoot}/scripts/jest/src/shared.js',
    '{workspaceRoot}/scripts/jest/src/conformance-cache-env.js',
    '{workspaceRoot}/tools/react-integration-tester/**',
  ];

  const groupName = 'React Integration Tester';
  const metadata = { targetGroups: { [groupName]: [] as string[] } };

  // creates atomized targets (per react version)
  for (const reactVersion of reactVersions) {
    const { hasTypeCheck, hasE2E, hasTest } = detectRitTargetsForVersion(
      projectRoot,
      reactVersion,
      isStorybookAdjacentProject,
      isLibraryWithStorybookAdjacentProject,
    );

    const ritRunOptionsForVersion = [
      hasTypeCheck ? 'type-check' : null,
      hasE2E ? 'e2e' : null,
      hasTest ? 'test' : null,
    ].filter(Boolean) as string[];

    if (ritRunOptionsForVersion.length === 0) {
      continue;
    }

    const projectSuffixId = 'ci';

    // For library with stories sibling and only type-check, do not create --prepare target
    const onlyTypeCheck = ritRunOptionsForVersion.length === 1 && ritRunOptionsForVersion[0] === 'type-check';
    const skipPrepare = onlyTypeCheck && isLibraryWithStorybookAdjacentProject;
    const targetNamePrepare = options.reactIntegrationTesting.targetName + '--' + reactVersion + '--prepare';

    if (!skipPrepare) {
      targets[targetNamePrepare] = {
        command: `${ritBin} --prepare-only --no-install --project-id ${projectSuffixId} --react ${reactVersion} --verbose`,
        options: {
          cwd: '{projectRoot}',
        },
        cache: true,
        inputs,
        outputs: [
          `{workspaceRoot}/tmp/rit/react-${reactVersion}/${config.projectJSON.name}-react-${reactVersion}-${projectSuffixId}`,
        ],
        // prepare only renders RIT templates under tmp/rit/ and requires no upstream builds
        dependsOn: [],
        metadata: {
          technologies: ['react-integration-tester'],
          description: `Run react integration tests against React ${reactVersion}`,
          help: {
            command: `${ritHelpBin} --help`,
            example: {},
          },
        },
      };
    }

    // run targets
    for (const runOption of ritRunOptionsForVersion) {
      const targetName = options.reactIntegrationTesting.targetName + '--' + reactVersion + '--' + runOption;

      if (runOption === 'type-check') {
        const defaultTargetDefinition = {
          command: `${ritBin} --project-id ${projectSuffixId} --react ${reactVersion} --run ${runOption} --verbose`,
          options: { cwd: '{projectRoot}' },
          cache: true,
          inputs,
          outputs: [],
          dependsOn: [targetNamePrepare, '^build'],
          metadata: {
            technologies: ['react-integration-tester'],
            description: `Run react integration tests against React ${reactVersion}`,
            help: {
              command: `${ritHelpBin} --help`,
              example: {},
            },
          },
        };
        if (isStorybookAdjacentProject) {
          targets[targetName] = defaultTargetDefinition;
        } else if (isLibraryWithStorybookAdjacentProject) {
          // convenience target created on library target scope, which runs the `*-stories` type-check
          targets[targetName] = {
            executor: 'nx:noop',
            dependsOn: [{ target: targetName, projects: `${config.projectJSON.name}-stories` }],
            cache: true,
          };
        } else {
          // General case: create a rit run target for type-check when detected
          targets[targetName] = defaultTargetDefinition;
        }
      } else {
        const projectTestDependsOn = config.projectJSON.targets?.test?.dependsOn;
        const dependsOn: TargetConfiguration['dependsOn'] =
          runOption === 'e2e'
            ? [targetNamePrepare, { target: 'build', projects: ['scripts-cypress'] }]
            : [
                targetNamePrepare,
                ...(isv8Lib ? ['^build'] : []),
                ...(projectTestDependsOn ?? []).filter(dep => !(isv8Lib && dep === '^build')),
              ];

        targets[targetName] = {
          command: `${ritBin} --project-id ${projectSuffixId} --react ${reactVersion} --run ${runOption} --verbose`,
          options: { cwd: '{projectRoot}' },
          cache: true,
          inputs,
          outputs: [],
          parallelism: true,
          dependsOn,
          metadata: {
            technologies: ['react-integration-tester'],
            description: `Run react integration tests against React ${reactVersion}`,
            help: {
              command: `${ritHelpBin} --help`,
              example: {},
            },
          },
        };
      }
    }
  }

  // main group default target
  targets[options.reactIntegrationTesting.targetName] = {
    executor: 'nx:noop',
    cache: true,
    dependsOn: Object.keys(targets)
      .filter(target => !target.includes('--prepare'))
      .map(target => {
        return {
          target,
          projects:
            isLibraryWithStorybookAdjacentProject && target.includes('--type-check')
              ? `${config.projectJSON.name}-stories`
              : 'self',
          params: 'forward',
        };
      }),
    inputs,
    outputs: [],
    metadata: {
      technologies: ['react-integration-tester'],
      description: `Run react integration tests against React ${reactVersions.join(', ')}`,
      help: {
        command: `${ritHelpBin} --help`,
        example: {},
      },
    },
  };

  metadata.targetGroups[groupName].push(...Object.keys(targets));

  return { targets, metadata };

  // Helper to detect rit targets for a specific react version. If a
  // `rit.config.js` entry exists for the version, prefer it; otherwise fall
  // back to file-existence checks.
  function detectRitTargetsForVersion(
    projectRootPath: string,
    reactVersion: string,
    storybookAdjacent: boolean,
    libraryWithStoriesAdj: boolean,
  ): { hasTypeCheck: boolean; hasE2E: boolean; hasTest: boolean } {
    const defaults = {
      hasTypeCheck: storybookAdjacent || libraryWithStoriesAdj,
      hasE2E: existsSync(join(projectRootPath, 'cypress.config.ts')) && !storybookAdjacent,
      hasTest:
        (existsSync(join(projectRootPath, 'jest.config.js')) ||
          existsSync(join(projectRootPath, 'jest.config.cjs')) ||
          existsSync(join(projectRootPath, 'jest.config.ts'))) &&
        !storybookAdjacent,
    };

    // web packages ship as `type: module`, so their CommonJS rit config uses `.cjs`; fall back to `.js`
    const ritConfigPathLocal = [
      resolve(projectRootPath, 'rit.config.cjs'),
      resolve(projectRootPath, 'rit.config.js'),
    ].find(candidate => existsSync(candidate));

    if (ritConfigPathLocal) {
      try {
        type RITConfig = { react: Record<string, { runConfig?: Record<string, { configPath: string }> }> };
        const loaded = require(ritConfigPathLocal);
        const rit: RITConfig = loaded?.default ?? loaded;

        if (rit && typeof rit === 'object' && rit.react && rit.react[reactVersion]) {
          const entry = rit.react[reactVersion];
          const runConfig = entry?.runConfig;

          const hasFromRit = (targetName: string): boolean | null => {
            const cfg = runConfig?.[targetName];
            // indicate 'not declared' so caller can fall back
            if (!cfg) {
              return null;
            }
            const configPath = cfg.configPath;
            return typeof configPath === 'string' && existsSync(join(projectRootPath, configPath));
          };

          // For targets declared in rit config, use that result. For targets not
          // declared, fall back to default presence-based checks.
          return {
            hasTypeCheck: hasFromRit('type-check') ?? defaults.hasTypeCheck,
            hasE2E: hasFromRit('e2e') ?? defaults.hasE2E,
            hasTest: hasFromRit('test') ?? defaults.hasTest,
          };
        }
      } catch (err) {
        // fall back to defaults below
        console.error('Error loading rit.config.js:', err);
      }
    }

    return {
      ...defaults,
    };
  }
}
