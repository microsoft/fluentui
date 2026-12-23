import * as fs from 'fs';
import * as path from 'path';

import { globSync } from 'glob';

import { lintImportTaskAll } from './lint-imports';

jest.mock('glob', () => ({ globSync: jest.fn() }));
jest.mock('@fluentui/scripts-monorepo', () => ({
  findGitRoot: () => process.cwd(),
  getAllPackageInfo: () => ({}),
}));
jest.mock('@fluentui/scripts-utils', () => ({
  readConfig: () => ({ name: '@test/examples' }),
}));

describe('example import linting', () => {
  let root: string;
  const cwd = process.cwd();

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(__dirname, '.glob-fixture-'));
    for (const [directory, filename] of [
      ['ShadowDOM', 'ShadowDOM.Button.Example.tsx'],
      ['Button', 'Button.Example.tsx'],
    ]) {
      const source = path.join(root, 'src', directory);
      fs.mkdirSync(source, { recursive: true });
      fs.writeFileSync(
        path.join(source, filename),
        "import { helper } from './ShadowHelper';\nexport const Example = helper;",
      );
      fs.writeFileSync(path.join(source, 'ShadowHelper.ts'), 'export const helper = 1;');
    }
    process.chdir(root);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('lint failed');
    });
  });

  afterEach(() => {
    process.chdir(cwd);
    jest.restoreAllMocks();
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('allows relative imports in ShadowDOM examples with native separators', async () => {
    jest.mocked(globSync).mockReturnValue([path.join(root, 'src', 'ShadowDOM', 'ShadowDOM.Button.Example.tsx')]);

    await expect(lintImportTaskAll()).resolves.toBeUndefined();
    expect(console.error).not.toHaveBeenCalled();
  });

  it('discovers real native paths and rejects only ordinary examples', async () => {
    jest.mocked(globSync).mockImplementation(jest.requireActual<typeof import('glob')>('glob').globSync);

    await expect(lintImportTaskAll()).rejects.toThrow('lint failed');
    expect(globSync).toHaveReturnedWith(
      expect.arrayContaining([
        path.join(root, 'src', 'Button', 'Button.Example.tsx'),
        path.join(root, 'src', 'ShadowDOM', 'ShadowDOM.Button.Example.tsx'),
      ]),
    );
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining(path.join('Button', 'Button.Example.tsx')));
    expect(console.error).not.toHaveBeenCalledWith(
      expect.stringContaining(path.join('ShadowDOM', 'ShadowDOM.Button.Example.tsx')),
    );

    fs.rmSync(path.join(root, 'src', 'Button'), { recursive: true });
    jest.mocked(console.error).mockClear();
    await expect(lintImportTaskAll()).resolves.toBeUndefined();
    expect(console.error).not.toHaveBeenCalled();
  });

  (process.platform === 'win32' ? it.skip : it)('preserves literal backslashes in POSIX file paths', async () => {
    const file = path.join(root, 'src', 'Literal\\Name.ts');
    fs.writeFileSync(file, "import { helper } from './ShadowDOM/ShadowHelper';");
    jest.mocked(globSync).mockReturnValue([file]);

    await expect(lintImportTaskAll()).resolves.toBeUndefined();
    expect(console.error).not.toHaveBeenCalled();
  });

  (process.platform === 'win32' ? it.skip : it)(
    'does not treat a POSIX backslash as a ShadowDOM directory',
    async () => {
      const file = path.join(root, 'src', 'ShadowDOM\\ShadowDOM.Button.Example.tsx');
      fs.writeFileSync(file, "import { helper } from './ShadowDOM/ShadowHelper';\nexport const Example = helper;");
      jest.mocked(globSync).mockReturnValue([file]);

      await expect(lintImportTaskAll()).rejects.toThrow('lint failed');
      expect(console.error).toHaveBeenCalledWith(expect.stringContaining('example files are using relative imports'));
    },
  );

  it('still rejects relative imports in ordinary examples', async () => {
    jest.mocked(globSync).mockReturnValue([path.join(process.cwd(), 'src', 'Button', 'Button.Example.tsx')]);

    await expect(lintImportTaskAll()).rejects.toThrow('lint failed');
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('example files are using relative imports'));
  });
});
