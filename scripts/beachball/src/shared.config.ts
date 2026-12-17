import fs from 'fs';
import path from 'path';

import type { BeachballConfig } from 'beachball';

import baseConfig from '../base.config';

import { renderEntry, renderHeader } from './customRenderers';

type SharedConfig = typeof baseConfig & Required<Pick<BeachballConfig, 'branch' | 'changelog' | 'hooks'>>;

export type ScopedConfig = SharedConfig & { scope: string[] };

/**
 * Shared Beachball release config.
 */
export const config: SharedConfig = {
  ...baseConfig,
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
  },
};
