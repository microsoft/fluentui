import * as fs from 'fs';
import * as path from 'path';

import { getStoriesPaths } from './main';

describe('SSR story discovery', () => {
  let root: string;
  const cwd = process.cwd();

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(__dirname, '.glob-fixture-{dev,qa}-[SSR]-'));
    process.chdir(root);
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    for (const filename of ['Button[Primary].stories.tsx', 'Button.stories.tsx', 'index.stories.ts']) {
      fs.writeFileSync(path.join(root, filename), '');
    }
    fs.mkdirSync(path.join(root, 'nested'));
    fs.writeFileSync(path.join(root, 'nested', 'Nested.stories.tsx'), '');
  });

  afterEach(() => {
    process.chdir(cwd);
    jest.restoreAllMocks();
    fs.rmSync(root, { recursive: true, force: true });
  });

  (process.platform === 'win32' ? it.skip : it)('preserves POSIX escapes for literal brackets', () => {
    expect(getStoriesPaths({ stories: '**/Button\\[Primary\\].stories.tsx', exclude: [] })).toEqual({
      allowedStories: [path.join(root, 'Button[Primary].stories.tsx')],
      excludedStories: [],
    });
  });

  it.each(['**/nested/**', './nested/**', 'nested/../nested/**'])(
    'keeps relative exclusion %s, index filtering and ordering under a literal glob-character root',
    exclude => {
      expect(getStoriesPaths({ stories: '**/*.stories.ts*', exclude: [exclude] })).toEqual({
        allowedStories: [path.join(root, 'Button.stories.tsx'), path.join(root, 'Button[Primary].stories.tsx')],
        excludedStories: [path.join(root, 'nested', 'Nested.stories.tsx')],
      });
    },
  );

  it('preserves absolute exclusion patterns', () => {
    const literalRoot = root.replace(/[{}[\]]/g, '[$&]');
    expect(getStoriesPaths({ stories: '**/*.stories.ts*', exclude: [path.join(literalRoot, 'nested', '**')] })).toEqual(
      {
        allowedStories: [path.join(root, 'Button.stories.tsx'), path.join(root, 'Button[Primary].stories.tsx')],
        excludedStories: [path.join(root, 'nested', 'Nested.stories.tsx')],
      },
    );
  });

  it('preserves a literal leading exclamation mark in a relative exclusion', () => {
    fs.writeFileSync(path.join(root, '!Literal.stories.tsx'), '');
    expect(getStoriesPaths({ stories: '**/*.stories.ts*', exclude: ['!Literal.stories.tsx'] })).toEqual({
      allowedStories: [
        path.join(root, 'Button.stories.tsx'),
        path.join(root, 'Button[Primary].stories.tsx'),
        path.join(root, 'nested', 'Nested.stories.tsx'),
      ],
      excludedStories: [path.join(root, '!Literal.stories.tsx')],
    });
  });

  (process.platform === 'win32' ? it.skip : it)('preserves POSIX escapes in exclusion patterns', () => {
    expect(getStoriesPaths({ stories: '**/*.stories.ts*', exclude: ['**/Button\\[Primary\\].stories.tsx'] })).toEqual({
      allowedStories: [path.join(root, 'Button.stories.tsx'), path.join(root, 'nested', 'Nested.stories.tsx')],
      excludedStories: [path.join(root, 'Button[Primary].stories.tsx')],
    });
  });

  (process.platform === 'win32' ? it : it.skip)('accepts native Windows pattern separators', () => {
    expect(getStoriesPaths({ stories: '**\\*.stories.ts*', exclude: ['**\\nested\\**'] })).toEqual({
      allowedStories: [path.join(root, 'Button.stories.tsx'), path.join(root, 'Button[Primary].stories.tsx')],
      excludedStories: [path.join(root, 'nested', 'Nested.stories.tsx')],
    });
  });
});
