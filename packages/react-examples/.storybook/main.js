import { getPreviewChannelGuardHead } from '@fluentui/scripts-storybook';
import { createStorybookWebpackConfig } from '@fluentui/scripts-webpack';
import * as fs from 'fs';
import * as path from 'path';
import { merge } from 'webpack-merge';

const config = /** @type {import('@storybook/react-webpack5').StorybookConfig} */ ({
  stories: getStories(),
  addons: ['@storybook/addon-a11y'],
  typescript: {
    // disable react-docgen-typescript due to perf issues
    // (also appears that it would require more configuration to work properly)
    reactDocgen: false,
  },
  webpackFinal: config => {
    const customConfig = createStorybookWebpackConfig(config);

    return merge(customConfig, {});
  },

  previewHead: head => getPreviewChannelGuardHead() + head,

  core: {
    disableTelemetry: true,
  },
  framework: {
    name: '@storybook/react-webpack5',
    options: {},
  },
});

function getStories() {
  const packageName = path.basename(process.cwd());

  if (!fs.existsSync(path.resolve(__dirname, '../src', packageName))) {
    throw new Error(`Package ${packageName} does not have examples!`);
  }

  // For @fluentui/react's storybook, also include examples from @fluentui/react-focus
  if (packageName === 'react') {
    return ['../src/react/**/*.stories.tsx', '../src/react-focus/**/*.stories.tsx'];
  }

  return [`../src/${packageName}/**/*.stories.tsx`];
}

export default config;
