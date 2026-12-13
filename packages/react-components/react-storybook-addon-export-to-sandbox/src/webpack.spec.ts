import { PresetConfig } from './public-types';
import { webpack, WebpackFinalOptions } from './webpack';
describe(`webpack`, () => {
  it(`should register webpack preset with defaults`, () => {
    const actual = webpack({ module: { rules: [] } }, {
      presetsList: [
        {
          name: 'node_modules/@fluentui/react-storybook-addon-export-to-sandbox/lib/preset.js',
          preset: {},
          options: {},
        },
      ],
    } as WebpackFinalOptions);

    expect(actual.module?.rules).toEqual([
      {
        enforce: 'pre',
        test: /\.stories\.(jsx?$|tsx?$)/,
        use: {
          loader: expect.stringContaining('babel-loader'),
          options: {
            parserOpts: { plugins: ['typescript', 'jsx'] },
            plugins: [
              [
                expect.stringContaining('babel-preset-storybook-full-source'),
                { importMappings: undefined, storyGranularity: 'file', cssModules: false },
              ],
            ],
          },
        },
      },
    ]);
  });

  it.each([
    'node_modules/@fluentui/react-storybook-addon-export-to-sandbox/lib/preset.js',
    '/repo/packages/react-components/react-storybook-addon-export-to-sandbox/temp/preset.ts',
    String.raw`C:\repo\node_modules\@fluentui\react-storybook-addon-export-to-sandbox\lib\preset.js`,
    String.raw`C:\repo\packages\react-components\react-storybook-addon-export-to-sandbox\temp\preset.ts`,
    String.raw`\\server\repo\packages\react-components\react-storybook-addon-export-to-sandbox\temp\preset.ts`,
  ])(`should register webpack preset with user provided options from %s`, name => {
    const actual = webpack({ module: { rules: [] } }, {
      presetsList: [
        {
          name,
          preset: {},
          options: {
            importMappings: {
              '@proj/foo': { replace: '@proj/moo' },
            },
            webpackRule: { test: /\.stories\.tsx?/, include: /foo-stories/ },
            babelLoaderOptionsUpdater: value => {
              return Object.assign(value, { presets: ['babel-foo-bar-preset'] });
            },
            storyGranularity: 'story',
          } as PresetConfig,
        },
      ],
    } as WebpackFinalOptions);

    expect(actual.module?.rules).toEqual([
      {
        enforce: 'pre',
        test: /\.stories\.tsx?/,
        include: /foo-stories/,
        use: {
          loader: expect.stringContaining('babel-loader'),
          options: {
            parserOpts: { plugins: ['typescript', 'jsx'] },
            plugins: [
              [
                expect.stringContaining('babel-preset-storybook-full-source'),
                {
                  importMappings: { '@proj/foo': { replace: '@proj/moo' } },
                  storyGranularity: 'story',
                  cssModules: false,
                },
              ],
            ],
            presets: ['babel-foo-bar-preset'],
          },
        },
      },
    ]);
  });

  it.each([
    ['boolean true', true as const],
    ['object with tokensFilePath', { tokensFilePath: '/path/to/tokens.css' }],
  ])(`should propagate cssModules config (%s) to babel plugin`, (_label, cssModules) => {
    const actual = webpack({ module: { rules: [] } }, {
      presetsList: [
        {
          name: 'node_modules/@fluentui/react-storybook-addon-export-to-sandbox/lib/preset.js',
          preset: {},
          options: { cssModules } as PresetConfig,
        },
      ],
    } as WebpackFinalOptions);

    expect(actual.module?.rules).toEqual([
      {
        enforce: 'pre',
        test: /\.stories\.(jsx?$|tsx?$)/,
        use: {
          loader: expect.stringContaining('babel-loader'),
          options: {
            parserOpts: { plugins: ['typescript', 'jsx'] },
            plugins: [
              [
                expect.stringContaining('babel-preset-storybook-full-source'),
                { importMappings: undefined, storyGranularity: 'file', cssModules },
              ],
            ],
          },
        },
      },
    ]);
  });
});
