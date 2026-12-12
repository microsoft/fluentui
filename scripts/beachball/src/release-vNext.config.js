require('./register').register();

const path = require('node:path');

const { readJsonFile, writeJsonFile } = require('@nx/devkit');
const semver = require('semver');

const { config: sharedConfig } = require('./shared.config');
const { getConfig } = require('./utils');

const { scope, groupConfig } = getConfig({ version: 'vNext' });

/**
 * @type {import('./shared.config').ScopedConfig}
 */
const config = {
  ...sharedConfig,
  scope,
  changelog: {
    ...sharedConfig.changelog,
    groups: [groupConfig],
  },
  hooks: {
    ...sharedConfig.hooks,
    /**
     * For official v9 releases, set prerelease packages' npm dist-tags before packing.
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
  },
};

module.exports = config;
