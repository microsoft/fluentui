import { type CreateNodesContextV2, type ProjectConfiguration, serializeJson } from '@nx/devkit';

import { TempFs } from './testing-utils/index';
import { type PackageJson } from '../types';
import { createNodesV2 } from './build-js-alias-plugin';

describe('build-js-alias-plugin', () => {
  const createNodesFunction = createNodesV2[1];
  let tempFs: TempFs;
  let context: CreateNodesContextV2;

  beforeEach(async () => {
    tempFs = new TempFs('build-js-alias-plugin-test');
    context = {
      nxJsonConfiguration: {},
      workspaceRoot: tempFs.tempDir,
    };
  });

  afterEach(() => {
    tempFs.cleanup();
  });

  it('adds a cached build-js noop alias for non-v9 projects with a package.json build script', async () => {
    await tempFs.createFiles({
      'packages/charts/chart-utilities/project.json': serializeJson({
        root: 'packages/charts/chart-utilities',
        name: 'chart-utilities',
        projectType: 'library',
        tags: ['charting'],
      } satisfies ProjectConfiguration),
      'packages/charts/chart-utilities/package.json': serializeJson({
        name: '@fluentui/chart-utilities',
        scripts: { build: 'just-scripts build' },
      } satisfies Partial<PackageJson>),
    });

    const results = await createNodesFunction(['packages/charts/chart-utilities/project.json'], undefined, context);
    expect(results[0][1].projects?.['packages/charts/chart-utilities']?.targets?.['build-js']).toEqual({
      executor: 'nx:noop',
      cache: true,
      dependsOn: ['build'],
    });
  });

  it('adds a cached build-js noop alias for projects with an explicit project.json build target', async () => {
    await tempFs.createFiles({
      'tools/custom-tool/project.json': serializeJson({
        root: 'tools/custom-tool',
        name: 'custom-tool',
        projectType: 'library',
        tags: ['tools'],
        targets: {
          build: { executor: 'nx:run-commands', options: { command: 'echo build' } },
        },
      } satisfies ProjectConfiguration),
      'tools/custom-tool/package.json': serializeJson({
        name: '@fluentui/custom-tool',
      } satisfies Partial<PackageJson>),
    });

    const results = await createNodesFunction(['tools/custom-tool/project.json'], undefined, context);
    expect(results[0][1].projects?.['tools/custom-tool']?.targets?.['build-js']).toEqual({
      executor: 'nx:noop',
      cache: true,
      dependsOn: ['build'],
    });
  });

  it('skips v9 non-stories libraries so workspace-plugin owns their SWC build-js target without dependsOn leakage', async () => {
    await tempFs.createFiles({
      'packages/react-components/react-button/library/project.json': serializeJson({
        root: 'packages/react-components/react-button/library',
        name: 'react-button',
        projectType: 'library',
        tags: ['vNext'],
      } satisfies ProjectConfiguration),
      'packages/react-components/react-button/library/package.json': serializeJson({
        name: '@fluentui/react-button',
        scripts: { build: 'nx build' },
      } satisfies Partial<PackageJson>),
    });

    const results = await createNodesFunction(
      ['packages/react-components/react-button/library/project.json'],
      undefined,
      context,
    );
    expect(results[0][1]).toEqual({});
  });

  it('skips projects without any build script or build target', async () => {
    await tempFs.createFiles({
      'apps/docs-only/project.json': serializeJson({
        root: 'apps/docs-only',
        name: 'docs-only',
        projectType: 'application',
        tags: ['vNext'],
      } satisfies ProjectConfiguration),
      'apps/docs-only/package.json': serializeJson({
        name: '@fluentui/docs-only',
        scripts: { lint: 'eslint .' },
      } satisfies Partial<PackageJson>),
    });

    const results = await createNodesFunction(['apps/docs-only/project.json'], undefined, context);
    expect(results[0][1]).toEqual({});
  });
});
