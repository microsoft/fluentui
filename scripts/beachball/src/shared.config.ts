import { execSync } from 'child_process';
import * as path from 'path';

import { readJsonFile, writeJsonFile } from '@nx/devkit';
import type { BeachballConfig } from 'beachball';
import * as semver from 'semver';

import baseConfig from '../base.config';

import { renderEntry, renderHeader } from './customRenderers';

type SharedConfig = typeof baseConfig & Required<Pick<BeachballConfig, 'branch' | 'changelog' | 'hooks'>>;

export type ScopedConfig = SharedConfig & { scope: string[] };

/**
 * Shared Beachball release config.
 */
export const config: SharedConfig = {
  ...baseConfig,
  // This can't be in the base config because people might use different names for remotes,
  // but it should be safe in release pipelines.
  branch: 'origin/master',
  changelog: {
    customRenderers: {
      renderHeader,
      renderEntry,
    },
  },
  hooks: {
    /**
     * For official releases, set prerelease packages' npm dist-tags before packing.
     * ESRP reads publishConfig.tag from the packed package.json, defaulting to "latest".
     * Since ESRP only sets one tag per publication, prereleases must use their own tag
     * (such as "beta") instead of "latest" plus a secondary tag.
     */
    prepublish: (packageRoot, name, bumpedVersion) => {
      const packageId = `${name}@${bumpedVersion}`;
      const releaseType = process.env.RELEASE_TYPE; // should be set in pipeline
      if (!releaseType) {
        throw new Error(`${packageId}: RELEASE_TYPE must be set before publishing packages`);
      }

      // Nightly/experimental releases set ESRP_NPM_TAG for the entire release. Don't also
      // set publishConfig.tag, since ESRP's precedence between the two settings is unclear.
      if (releaseType !== 'official') {
        return;
      }

      const parsedVersion = semver.parse(bumpedVersion);
      if (!parsedVersion) {
        throw new Error(`${packageId}: invalid package version`);
      }
      const prereleaseTag = parsedVersion.prerelease[0];
      if (prereleaseTag === undefined) {
        return;
      }

      if (typeof prereleaseTag === 'number' || semver.validRange(prereleaseTag)) {
        throw new Error(
          `${packageId}: prerelease identifier "${prereleaseTag}" is not a usable npm dist-tag. ` +
            'Use a named prerelease version (e.g. "-beta.0").',
        );
      }

      const packageJsonPath = path.join(packageRoot, 'package.json');
      const packageJson = readJsonFile(packageJsonPath);
      packageJson.publishConfig = { ...packageJson.publishConfig, tag: prereleaseTag };
      writeJsonFile(packageJsonPath, packageJson);
    },
    precommit: () => {
      try {
        const generators = [
          // Fixes any dependency mismatches caused by beachball scoping
          'dependency-mismatch',
          // Fixes unwanted pre-release dependency bumps caused by beachball
          'normalize-package-dependencies',
        ];

        generators.forEach(generator => {
          const cmd = `yarn nx g @fluentui/workspace-plugin:${generator}`;
          const out = execSync(cmd);
          console.log(out.toString());
        });

        const out = execSync('yarn install --mode=update-lockfile');
        console.log(out.toString());
      } catch (err) {
        console.error(err);
      }
    },
  },
};
