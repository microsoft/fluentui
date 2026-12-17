import { execSync } from 'child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import { getAllPackageInfo } from '@fluentui/scripts-monorepo';
import * as semver from 'semver';

import headlessConfig from './release-headless.config';
import toolsConfig from './release-tools.config';
import v8Config from './release-v8.config';
import vNextConfig from './release-vNext.config';
import webComponentsConfig from './release-web-components.config';
import { config as sharedConfig } from './shared.config';

jest.mock('child_process', () => ({
  ...jest.requireActual<typeof import('child_process')>('child_process'),
  execSync: jest.fn(),
}));

describe(`beachball configs`, () => {
  const execSyncMock = jest.mocked(execSync);
  const precommit = sharedConfig.hooks.precommit;

  if (!precommit) {
    throw new Error('Expected the shared Beachball config to define a precommit hook');
  }

  beforeAll(() => {
    jest.spyOn(console, 'log').mockImplementation();
  });

  beforeEach(() => {
    execSyncMock.mockReset();
    execSyncMock.mockReturnValue(Buffer.from(''));
  });

  it(`should generate shared config`, () => {
    expect(sharedConfig).toEqual({
      access: 'public',
      branch: 'master',
      changehint: "Run 'yarn change' to generate a change file",
      commit: false,
      disallowedChangeTypes: ['major'],
      generateChangelog: true,
      hooks: {
        prepublish: expect.any(Function),
        precommit: expect.any(Function),
      },
      ignorePatterns: [
        '**/*.{shot,snap}',
        '**/*.{test,spec,cy}.{ts,tsx}',
        '**/*.stories.{ts,tsx}',
        '**/.eslintrc.*',
        '**/eslint.config.*',
        '**/rit.config.js',
        '**/__fixtures__/**',
        '**/__mocks__/**',
        '**/README.md',
        '**/docs/**',
        '**/documentation/**',
        '**/stories/**',
        '**/.storybook/**',
        '**/bundle-size/**',
        '**/monosize.config.mjs',
        '**/bundle-isolation.config.json',
        '**/common/isConformant.ts',
        '**/src/testing/**',
        '**/src/e2e/**',
        '**/config/tests.js',
        '**/jest.config.js',
        '**/SPEC*.md',
        '**/tests/**',
      ],
      registry: 'https://registry.npmjs.org',
      changelog: {
        customRenderers: {
          renderEntry: expect.any(Function),
          renderHeader: expect.any(Function),
        },
      },
    });
  });

  it(`should normalize package dependencies and update the lockfile before committing`, () => {
    precommit(process.cwd());

    expect(execSyncMock.mock.calls).toEqual([
      ['yarn nx g @fluentui/workspace-plugin:dependency-mismatch'],
      ['yarn nx g @fluentui/workspace-plugin:normalize-package-dependencies'],
      ['yarn install --mode=update-lockfile'],
    ]);
  });

  it(`should log precommit finalization failures`, () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
    const error = new Error('dependency normalization failed');
    execSyncMock.mockImplementationOnce(() => {
      throw error;
    });

    expect(() => precommit(process.cwd())).not.toThrow();
    expect(consoleErrorSpy).toHaveBeenCalledWith(error);
    expect(execSyncMock).toHaveBeenCalledTimes(1);

    consoleErrorSpy.mockRestore();
  });

  it(`should generate v8 release config`, () => {
    expect([...v8Config.scope].sort()).toEqual([
      'packages/api-docs',
      'packages/azure-themes',
      'packages/charts/chart-utilities',
      'packages/charts/react-charting',
      'packages/codemods',
      'packages/common-styles',
      'packages/cra-template',
      'packages/date-time-utilities',
      'packages/dom-utilities',
      'packages/example-data',
      'packages/fluent2-theme',
      'packages/font-icons-mdl2',
      'packages/foundation-legacy',
      'packages/jest-serializer-merge-styles',
      'packages/keyboard-key',
      'packages/merge-styles',
      'packages/monaco-editor',
      'packages/public-docsite-setup',
      'packages/react',
      'packages/react-cards',
      'packages/react-date-time',
      'packages/react-docsite-components',
      'packages/react-experiments',
      'packages/react-file-type-icons',
      'packages/react-focus',
      'packages/react-hooks',
      'packages/react-icon-provider',
      'packages/react-icons-mdl2',
      'packages/react-icons-mdl2-branded',
      'packages/react-monaco-editor',
      'packages/react-window-provider',
      'packages/scheme-utilities',
      'packages/set-version',
      'packages/style-utilities',
      'packages/test-utilities',
      'packages/theme',
      'packages/theme-samples',
      'packages/utilities',
      'packages/webpack-utilities',
    ]);

    // Ensure that no vNext packages are included in the v8 release
    expect(v8Config.scope.some(scope => scope.startsWith('packages/react-components'))).toBe(false);

    expect(v8Config.changelog).toEqual(sharedConfig.changelog);
  });

  it(`should generate vNext release config`, () => {
    expect(vNextConfig.changelog.customRenderers).toEqual(sharedConfig.changelog.customRenderers);
    expect(vNextConfig.changelog.groups).toEqual([
      {
        changelogPath: 'packages/react-components/react-components',
        mainPackageName: '@fluentui/react-components',
        include: vNextConfig.scope,
      },
    ]);

    // Ensure that vNext config does not include "tools" packages
    expect(vNextConfig.scope.some(scope => toolsConfig.scope.includes(scope))).toBe(false);

    // Ensure that vNext config does not include "react-headless" packages
    expect(vNextConfig.scope.some(scope => headlessConfig.scope.includes(scope))).toBe(false);
  });

  it(`should generate web-components release config`, () => {
    expect([...webComponentsConfig.scope].sort()).toEqual([
      'packages/charts/chart-web-components',
      'packages/web-components',
    ]);

    expect(webComponentsConfig.changelog).toEqual(sharedConfig.changelog);
  });

  it(`should generate react-headless release config`, () => {
    expect(headlessConfig.scope).toEqual(
      expect.arrayContaining(['packages/react-components/react-headless-components-preview/library']),
    );

    // Ensure only headless packages are included, not broader vNext or tools packages
    const nonHeadlessScopes = [
      'packages/react-components/react-components',
      'packages/react-components/react-button',
      'packages/react',
    ];
    expect(headlessConfig.scope.some(scope => nonHeadlessScopes.includes(scope))).toBe(false);

    expect(headlessConfig.changelog).toEqual(sharedConfig.changelog);
  });

  it(`should generate tools release config`, () => {
    expect(toolsConfig.scope).toEqual(
      expect.arrayContaining([
        'packages/react-components/babel-preset-storybook-full-source',
        'packages/react-components/eslint-plugin-react-components',
        'packages/react-components/react-conformance-griffel',
        'packages/react-components/react-storybook-addon',
        'packages/react-components/react-storybook-addon-export-to-sandbox',
        'packages/react-conformance',
      ]),
    );

    // Ensure that no v8/vNext UI packages are included in the tools release
    const nonToolsScopes = [
      'packages/react-components/react-components',
      'packages/react-components/react-text',
      'packages/react-components/react-card',
      'packages/react',
    ];
    const hasToolsTag = toolsConfig.scope.some(scope => nonToolsScopes.includes(scope));
    expect(hasToolsTag).toBe(false);

    expect(toolsConfig.changelog).toEqual(sharedConfig.changelog);
  });
});

describe('prerelease package tags', () => {
  const prereleasePackages = Object.values(getAllPackageInfo()).filter(
    ({ packageJson }) =>
      !packageJson.private &&
      // this means the package is about to be promoted to stable
      !packageJson.beachball?.disallowedChangeTypes?.includes('prerelease') &&
      semver.prerelease(packageJson.version),
  );

  // Any prerelease package must explicitly declare its prerelease tag in both `beachball.tag`
  // (for beachball) and `publishConfig.tag` (for ESRP publishing). The duplication is unfortunate,
  // but it's trivially validated here and is the easiest way to ensure the same tag is used
  // in both contexts. (shared.config.ts also removes the )
  it.each(prereleasePackages)(
    '$packageJson.name configures the prerelease tag for Beachball and ESRP',
    ({ packageJson }) => {
      const tag = packageJson.beachball?.tag;
      expect(tag).toEqual(expect.any(String));
      expect(packageJson.publishConfig).toEqual(expect.objectContaining({ tag }));
    },
  );

  // See comment in shared.config.ts for why this is needed
  describe('prepublish hook', () => {
    const prepublish = sharedConfig.hooks.prepublish;
    if (!prepublish) {
      throw new Error('Expected the shared Beachball config to define a prepublish hook');
    }

    const packageJson = {
      name: '@fluentui/test-release-tags',
      version: '9.0.0-beta.1',
      beachball: { tag: 'beta' },
      publishConfig: { tag: 'beta', access: 'public' },
    };
    let packageRoot: string;
    let packageJsonPath: string;

    beforeEach(() => {
      jest.replaceProperty(process, 'env', { ...process.env, RELEASE_TYPE: 'nightly' });
      packageRoot = mkdtempSync(join(tmpdir(), 'fluentui-release-tags-'));
      packageJsonPath = join(packageRoot, 'package.json');
      writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2));
    });

    afterEach(() => {
      jest.restoreAllMocks();
      rmSync(packageRoot, { recursive: true, force: true });
    });

    it.each(['nightly', 'experimental'])('removes only publishConfig.tag for %s releases', releaseType => {
      process.env.RELEASE_TYPE = releaseType;

      prepublish(packageRoot, packageJson.name, packageJson.version, {});

      expect(JSON.parse(readFileSync(packageJsonPath, 'utf8'))).toEqual({
        ...packageJson,
        publishConfig: { access: 'public' },
      });
    });

    it.each(['official', undefined])('leaves package tags unchanged for RELEASE_TYPE=%s', releaseType => {
      if (releaseType === undefined) {
        delete process.env.RELEASE_TYPE;
      } else {
        process.env.RELEASE_TYPE = releaseType;
      }

      prepublish(packageRoot, packageJson.name, packageJson.version, {});

      expect(JSON.parse(readFileSync(packageJsonPath, 'utf8'))).toEqual(packageJson);
    });

    it.each([undefined, { access: 'public' }])(
      'leaves a package without a publishConfig.tag unchanged (%j)',
      publishConfig => {
        const untaggedPackage = { ...packageJson, publishConfig };
        if (publishConfig === undefined) {
          delete untaggedPackage.publishConfig;
        }
        writeFileSync(packageJsonPath, JSON.stringify(untaggedPackage, null, 2));

        prepublish(packageRoot, packageJson.name, packageJson.version, {});

        expect(JSON.parse(readFileSync(packageJsonPath, 'utf8'))).toEqual(untaggedPackage);
      },
    );
  });
});
