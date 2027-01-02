/* eslint-disable @typescript-eslint/no-shadow */
import {
  type CreateNodesV2,
  createNodesFromFiles,
  TargetConfiguration,
  CreateNodesContextV2,
  CreateNodesResult,
} from '@nx/devkit';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { type TaskBuilderConfig, assertProjectExists, resolveRootTsconfigInput } from './shared';

const ROOT_STORYBOOK_REF_RE = /\.\.\/\.storybook\/(main|preview)\b/;
const STORYBOOK_CONFIG_FILES = ['main.js', 'main.cjs', 'main.ts', 'preview.js', 'preview.cjs', 'preview.ts'];
const BABEL_PRESET_STORYBOOK_PROJECT = 'babel-preset-storybook-full-source';
const BABEL_PRESET_STORYBOOK_ROOT = 'packages/react-components/babel-preset-storybook-full-source';
const ROOT_STORYBOOK_TYPE_INPUT_PROJECTS = [BABEL_PRESET_STORYBOOK_PROJECT, 'react-storybook-addon-export-to-sandbox'];
const DECLARATION_INPUT_PILOT_ROOTS = new Set([
  'packages/react-components/react-utilities',
  'packages/react-components/react-button/library',
]);

interface TypeCheckPluginOptions {
  targetName?: string;
}

const typescriptConfigGlob = '**/tsconfig.json';

export const createNodesV2: CreateNodesV2<TypeCheckPluginOptions> = [
  typescriptConfigGlob,
  (configFiles, options, context) => {
    return createNodesFromFiles(
      (configFile, options, context) => {
        return createNodesInternal(configFile, options, context);
      },
      configFiles,
      options,
      context,
    );
  },
];

// ===================================================================================================================

function normalizeOptions(options: TypeCheckPluginOptions | undefined): Required<TypeCheckPluginOptions> {
  options ??= {};
  options.targetName ??= 'type-check';

  return options as Required<TypeCheckPluginOptions>;
}

function createNodesInternal(
  configFilePath: string,
  options: TypeCheckPluginOptions | undefined,
  context: CreateNodesContextV2,
): CreateNodesResult {
  const projectRoot = dirname(configFilePath);

  if (!assertProjectExists(projectRoot, context)) {
    return {};
  }

  const normalizedOptions = normalizeOptions(options);

  const targetConfig = buildTypeCheckTarget(normalizedOptions, context, {}, projectRoot);

  return {
    projects: {
      [projectRoot]: {
        targets: {
          [normalizedOptions.targetName]: targetConfig,
        },
      },
    },
  };
}

function usesRootStorybookConfig(workspaceRoot: string, projectRoot: string): boolean {
  if (projectRoot === BABEL_PRESET_STORYBOOK_ROOT) {
    return false;
  }

  const storybookDir = join(workspaceRoot, projectRoot, '.storybook');
  if (!existsSync(join(storybookDir, 'tsconfig.json'))) {
    return false;
  }

  for (const fileName of STORYBOOK_CONFIG_FILES) {
    const filePath = join(storybookDir, fileName);
    if (existsSync(filePath) && ROOT_STORYBOOK_REF_RE.test(readFileSync(filePath, 'utf8'))) {
      return true;
    }
  }

  return false;
}

export function buildTypeCheckTarget(
  _options: TypeCheckPluginOptions,
  context: CreateNodesContextV2,
  _config: TaskBuilderConfig,
  projectRoot?: string,
) {
  const hasRootStorybook = Boolean(projectRoot && usesRootStorybookConfig(context.workspaceRoot, projectRoot));
  const rootTsconfigInput = projectRoot
    ? resolveRootTsconfigInput(projectRoot, context.workspaceRoot)
    : '{workspaceRoot}/tsconfig.base.json';

  const targetConfig: TargetConfiguration = {
    executor: '@fluentui/workspace-plugin:type-check',
    cache: true,
    dependsOn: [
      'build',
      '^build',
      // Root .storybook/main.js and .storybook/preview.js type-import react-storybook-addon-export-to-sandbox/src/index,
      // which imports @fluentui/babel-preset-storybook-full-source via node_modules when tsc runs with --baseUrl <projectRoot>.
      ...(hasRootStorybook ? [{ projects: [BABEL_PRESET_STORYBOOK_PROJECT], target: 'build' }] : []),
    ],
    // Match common tsconfig variants (tsconfig.json, tsconfig.lib.json, tsconfig.spec.json, ...)
    inputs: [
      'default',
      ...(projectRoot && DECLARATION_INPUT_PILOT_ROOTS.has(projectRoot)
        ? [
            '^packageJson',
            'declarationOutputs',
            '{workspaceRoot}/package.json',
            '{workspaceRoot}/yarn.lock',
            '{workspaceRoot}/.yarnrc.yml',
            '{workspaceRoot}/typings/**/*',
            '{workspaceRoot}/tools/workspace-plugin/src/executors/type-check/**/*',
            '{workspaceRoot}/tools/workspace-plugin/src/plugins/type-check-plugin.ts',
            '{workspaceRoot}/tools/workspace-plugin/src/plugins/shared.ts',
          ]
        : ['^production']),
      '{projectRoot}/tsconfig.json',
      '{projectRoot}/tsconfig*.json',
      rootTsconfigInput,
      ...(hasRootStorybook
        ? [
            '{workspaceRoot}/.storybook/**',
            {
              input: 'production',
              projects: ROOT_STORYBOOK_TYPE_INPUT_PROJECTS,
            },
          ]
        : []),
      { externalDependencies: ['typescript'] },
    ],
    metadata: {
      technologies: ['typescript'],
      description: 'Type check code with TypeScript',
    },
  };

  return targetConfig;
}
