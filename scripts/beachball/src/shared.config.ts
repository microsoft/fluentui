import type { BeachballConfig } from 'beachball';

import { renderEntry, renderHeader } from './customRenderers';
import baseConfig from '../base.config';

type SharedConfig = typeof baseConfig & Required<Pick<BeachballConfig, 'branch' | 'changelog'>>;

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
};
