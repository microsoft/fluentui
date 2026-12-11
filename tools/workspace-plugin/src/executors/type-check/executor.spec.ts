import { type ExecutorContext, logger } from '@nx/devkit';
import { readJsonFile } from '@nx/devkit';
import fs from 'node:fs';
// @ts-expect-error - artificially added to mock promisify
import { __asyncExecMock } from 'node:util';

import { type TypeCheckExecutorSchema } from './schema';
import executor from './executor';
import { createTsConfigWithoutPathAliases } from '../../utils';

const options: TypeCheckExecutorSchema = {};
const mockContext: ExecutorContext = {
  root: '/root',
  cwd: process.cwd(),
  isVerbose: false,
  projectName: 'my-lib',
  projectsConfigurations: {
    version: 2,
    projects: {
      'my-lib': {
        root: 'libs/my-lib',
        targets: {
          'type-check': { executor: '@fluentui/workspace-plugin:type-check', options: {} },
        },
      },
    },
  },
  nxJsonConfiguration: {},
  projectGraph: { nodes: {}, dependencies: {} },
};

jest.mock('node:child_process');
jest.mock('node:util', () => {
  const asyncExecMock = jest.fn((_command: string) => {
    return Promise.resolve();
  });
  return {
    ...jest.requireActual('node:util'),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    promisify: (_fn: any) => {
      return asyncExecMock;
    },
    __asyncExecMock: asyncExecMock,
  };
});
jest.mock('../../utils', () => {
  return {
    ...jest.requireActual('../../utils'),
    // the real implementation writes a transient tsconfig next to the project config, which
    // does not exist in this unit test - assert on the generated file name instead
    createTsConfigWithoutPathAliases: jest.fn((tsConfigPath: string, purpose: string) => {
      const { basename, dirname, join } = jest.requireActual('node:path');
      return {
        path: join(
          dirname(tsConfigPath),
          `tsconfig.__generated-no-path-aliases-${purpose}-<unique>-${basename(tsConfigPath)}`,
        ),
        cleanup: jest.fn(),
      };
    }),
  };
});
jest.mock('@nx/devkit', () => {
  return {
    ...jest.requireActual('@nx/devkit'),
    readJsonFile: jest.fn(jest.requireActual('@nx/devkit').readJsonFile),
  };
});

describe('TypeCheck Executor', () => {
  let loggerErrorSpy: jest.Spied<typeof logger.error>;

  beforeEach(() => {
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    const noop = () => {};
    loggerErrorSpy = jest.spyOn(logger, 'error').mockImplementation(noop);
  });

  it('should fail if project root tsconfig.json is missing', async () => {
    const output = await executor(options, mockContext);
    expect(output.success).toBe(false);
    expect(loggerErrorSpy.mock.calls.flat()[0]).toMatchInlineSnapshot(
      `"Cannot find tsconfig.json at \\"/root/libs/my-lib/tsconfig.json\\""`,
    );
  });

  it('should pass', async () => {
    jest.spyOn(fs, 'existsSync').mockReturnValue(true);
    const readJsonFileMock = readJsonFile as jest.Mock;
    readJsonFileMock.mockReturnValue({
      references: [{ path: './tsconfig.lib.json' }, { path: './tsconfig.spec.json' }],
    });
    const promisifyCallMock = __asyncExecMock as jest.Mock;

    const output = await executor(options, mockContext);

    expect(promisifyCallMock.mock.calls.flat()).toEqual([
      'tsc -p /root/libs/my-lib/tsconfig.__generated-no-path-aliases-type-check-<unique>-tsconfig.lib.json --pretty --noEmit',
      'tsc -p /root/libs/my-lib/tsconfig.__generated-no-path-aliases-type-check-<unique>-tsconfig.spec.json --pretty --noEmit',
    ]);

    expect(output.success).toBe(true);
  });

  it('should exec type checking only on non excluded configs', async () => {
    jest.spyOn(fs, 'existsSync').mockReturnValue(true);
    const readJsonFileMock = readJsonFile as jest.Mock;
    readJsonFileMock.mockReturnValue({
      references: [{ path: './tsconfig.lib.json' }, { path: './tsconfig.spec.json' }],
    });
    const promisifyCallMock = __asyncExecMock as jest.Mock;

    const output = await executor({ ...options, excludeProject: { spec: true, e2e: false } }, mockContext);

    expect(promisifyCallMock.mock.calls.flat()).toEqual([
      'tsc -p /root/libs/my-lib/tsconfig.__generated-no-path-aliases-type-check-<unique>-tsconfig.lib.json --pretty --noEmit',
    ]);

    expect(output.success).toBe(true);
  });

  it('should keep configs until a sibling compiler exits after another fails', async () => {
    jest.spyOn(fs, 'existsSync').mockReturnValue(true);
    jest.mocked(readJsonFile).mockReturnValue({
      references: [{ path: './tsconfig.lib.json' }, { path: './tsconfig.spec.json' }],
    });
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    let finishSibling!: () => void;
    const execMock = __asyncExecMock as jest.Mock;
    execMock.mockRejectedValueOnce({ stdout: 'compiler failure' }).mockImplementationOnce(
      () =>
        new Promise<void>(resolve => {
          finishSibling = resolve;
        }),
    );
    let completed = false;
    const pending = executor(options, mockContext).then(result => {
      completed = true;
      return result;
    });
    await new Promise(resolve => {
      setImmediate(resolve);
    });
    const generated = jest.mocked(createTsConfigWithoutPathAliases).mock.results.map(result => result.value);

    expect(completed).toBe(false);
    for (const config of generated) {
      expect(config.cleanup).not.toHaveBeenCalled();
    }
    finishSibling();
    await expect(pending).resolves.toEqual({ success: false });
    expect(console.error).toHaveBeenCalledWith('compiler failure');
    for (const config of generated) {
      expect(config.cleanup).toHaveBeenCalledTimes(1);
    }
  });
});
