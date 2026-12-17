import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

import type { BeachballConfig } from 'beachball';

import baseConfig from '../base.config';

import { renderEntry, renderHeader } from './customRenderers';

type SharedConfig = typeof baseConfig & Required<Pick<BeachballConfig, 'branch' | 'changelog' | 'hooks' | 'registry'>>;

export type ScopedConfig = SharedConfig & { scope: string[] };

/**
 * Shared Beachball release config.
 */
export const config: SharedConfig = {
  ...baseConfig,
  // In beachball v3 alpha, this is required if BEACHBALL_NPM_TOKEN is used.
  registry: 'https://registry.npmjs.org',
  changelog: {
    customRenderers: {
      renderHeader,
      renderEntry,
    },
  },
  hooks: {
    /**
     * Only run during the "pack" step of releases:
     * For nightly and experimental releases, remove per-package publishConfig.tag from prerelease
     * packages to ensure that ESRP_NPM_TAG is used as the npm dist-tag.
     */
    prepublish: packageRoot => {
      if (process.env.RELEASE_TYPE !== 'nightly' && process.env.RELEASE_TYPE !== 'experimental') {
        return;
      }

      const packageJsonPath = path.join(packageRoot, 'package.json');
      const packageJson = require(packageJsonPath);
      if (packageJson.publishConfig?.tag) {
        delete packageJson.publishConfig.tag;
        fs.writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2));
      }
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
