import { dirname, join } from 'node:path';
import {
  type CreateNodesContextV2,
  type CreateNodesResult,
  type CreateNodesV2,
  type ProjectConfiguration,
  createNodesFromFiles,
  readJsonFile,
} from '@nx/devkit';

import { type PackageJson } from '../types';
import { assertProjectExists, projectConfigGlob } from './shared';

/**
 * Exposes `build-js` as a cached `nx:noop` alias to `build` for every non-v9-library project
 * across the workspace (including projects outside `workspace-plugin`'s `include` list such as
 * `chart-utilities`, `theme`, and `web-components`) so `^build-js` dependency chains work
 * seamlessly across mixed v9/v8/tool graphs.
 *
 * v9 non-stories libraries receive the SWC-only `build-js` target from `workspace-plugin.ts`.
 */
export const createNodesV2: CreateNodesV2 = [
  projectConfigGlob,
  async (configFiles, options, context) => {
    return createNodesFromFiles(
      (configFile, _options, ctx) => createNodesInternal(configFile, ctx),
      configFiles,
      options,
      context,
    );
  },
];

function createNodesInternal(configFilePath: string, context: CreateNodesContextV2): CreateNodesResult {
  const projectRoot = dirname(configFilePath);

  if (!assertProjectExists(projectRoot, context)) {
    return {};
  }

  const projectJSON: ProjectConfiguration = readJsonFile(join(context.workspaceRoot, projectRoot, 'project.json'));
  const packageJSON: PackageJson = readJsonFile(join(context.workspaceRoot, projectRoot, 'package.json'));
  const tags = projectJSON.tags ?? [];

  const isV9Library = projectJSON.projectType === 'library' && tags.includes('vNext') && !tags.includes('type:stories');
  if (isV9Library) {
    return {};
  }

  if (!packageJSON.scripts?.build && !projectJSON.targets?.build) {
    return {};
  }

  return {
    projects: {
      [projectRoot]: {
        targets: {
          'build-js': {
            executor: 'nx:noop',
            cache: true,
            dependsOn: ['build'],
          },
        },
      },
    },
  };
}
