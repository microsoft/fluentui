import * as fs from 'node:fs';
import * as path from 'node:path';

// eslint-disable-next-line import/no-extraneous-dependencies
import { exec } from 'just-scripts-utils';

import { typeCheck, typeCheckWithConfigOverride } from './type-check';
import { createTsConfigWithoutPathAliases, getTsPathAliasesConfig } from './utils';

jest.mock('just-scripts-utils', () => ({ exec: jest.fn() }));
jest.mock('./utils', () => ({
  ...jest.requireActual('./utils'),
  getTsPathAliasesConfig: jest.fn(),
  createTsConfigWithoutPathAliases: jest.fn(),
}));

describe('parallel type checks', () => {
  const originalCwd = process.cwd();
  const originalExitCode = process.exitCode;
  const config = { compilerOptions: { strict: true } };
  let root: string;
  let cleanups: jest.Mock[];

  beforeEach(() => {
    const tmpRoot = path.join(__dirname, '../tmp');
    fs.mkdirSync(tmpRoot, { recursive: true });
    root = fs.mkdtempSync(path.join(tmpRoot, 'parallel-type-check-'));
    process.chdir(root);
    const solution = { references: [{ path: 'tsconfig.lib.json' }, { path: 'tsconfig.spec.json' }] };
    fs.writeFileSync('tsconfig.json', JSON.stringify(solution));
    for (const ref of solution.references) {
      fs.writeFileSync(ref.path, JSON.stringify(config));
    }
    cleanups = [];
    jest.mocked(getTsPathAliasesConfig).mockReturnValue({
      isUsingTsSolutionConfigs: true,
      tsConfigs: { root: solution },
    } as ReturnType<typeof getTsPathAliasesConfig>);
    jest.mocked(createTsConfigWithoutPathAliases).mockImplementation(ref => {
      const generated = `${ref}.generated.json`;
      fs.copyFileSync(ref, generated);
      const cleanup = jest.fn(() => fs.unlinkSync(generated));
      cleanups.push(cleanup);
      return { path: generated, cleanup };
    });
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(process, 'exit').mockImplementation((() => {
      process.exitCode = 1;
    }) as typeof process.exit);
  });

  afterEach(() => {
    process.chdir(originalCwd);
    process.exitCode = originalExitCode;
    jest.restoreAllMocks();
    jest.resetAllMocks();
    fs.rmSync(root, { recursive: true, force: true });
  });

  it.each([false, true])('should wait for all compilers before cleanup (override: %s)', async override => {
    let finishSibling!: () => void;
    jest
      .mocked(exec)
      .mockRejectedValueOnce({ stdout: 'compiler failure' })
      .mockImplementationOnce(
        () =>
          new Promise(resolve => {
            finishSibling = () => resolve(undefined);
          }),
      )
      .mockResolvedValue(undefined);
    let completed = false;
    const run = override
      ? typeCheckWithConfigOverride(original => ({ ...original, compilerOptions: { strict: false } }))
      : typeCheck();
    const pending = run!.then(() => {
      completed = true;
    });

    await new Promise(resolve => {
      setImmediate(resolve);
    });
    expect(completed).toBe(false);
    for (const cleanup of cleanups) {
      expect(cleanup).not.toHaveBeenCalled();
    }
    expect(fs.existsSync('tsconfig.spec.json.generated.json')).toBe(true);
    expect(JSON.parse(fs.readFileSync('tsconfig.spec.json', 'utf-8')).compilerOptions.strict).toBe(!override);

    finishSibling();
    await pending;
    expect(process.exitCode).toBe(1);
    expect(process.exit).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith('compiler failure');
    for (const cleanup of cleanups) {
      expect(cleanup).toHaveBeenCalledTimes(1);
    }
    expect(JSON.parse(fs.readFileSync('tsconfig.spec.json', 'utf-8'))).toEqual(config);
  });

  it.each([false, true])('should clean up successful checks (override: %s)', async override => {
    jest.mocked(exec).mockResolvedValue(undefined);
    if (override) {
      await typeCheckWithConfigOverride(original => ({ ...original, compilerOptions: { strict: false } }));
    } else {
      await typeCheck();
    }

    expect(process.exitCode).toBe(originalExitCode);
    expect(console.error).not.toHaveBeenCalled();
    for (const cleanup of cleanups) {
      expect(cleanup).toHaveBeenCalledTimes(1);
    }
    expect(JSON.parse(fs.readFileSync('tsconfig.spec.json', 'utf-8'))).toEqual(config);
  });
});
