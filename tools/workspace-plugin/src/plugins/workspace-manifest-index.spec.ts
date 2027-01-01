import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { serializeJson } from '@nx/devkit';

import { TempFs } from './testing-utils/index';

const scriptPath = resolve(__dirname, 'workspace-manifest-index.js');

function runIndex(cwd: string): string {
  const result = spawnSync(process.execPath, [scriptPath], { cwd, encoding: 'utf8' });
  expect(result.status).toBe(0);
  expect(result.stderr).toBe('');
  return result.stdout;
}

describe('workspace-manifest-index', () => {
  let tempFs: TempFs;

  beforeEach(() => {
    tempFs = new TempFs('workspace-manifest-index');
  });

  afterEach(() => {
    tempFs.cleanup();
  });

  it.each([
    ['array', ['packages/*', '!packages/excluded']],
    ['object', { packages: ['packages/*', '!packages/excluded'] }],
  ])('should output a sorted index respecting exclusions for %s workspaces', async (_format, workspaces) => {
    await tempFs.createFiles({
      'package.json': serializeJson({ workspaces }),
      'packages/zeta/package.json': serializeJson({ name: '@fixture/zeta' }),
      'packages/alpha/package.json': serializeJson({ name: '@fixture/alpha' }),
      'packages/excluded/package.json': serializeJson({ name: '@fixture/excluded' }),
    });

    expect(runIndex(tempFs.tempDir)).toBe('packages/alpha:@fixture/alpha\npackages/zeta:@fixture/zeta\n');
  });

  it('should stay identical when package dependencies or description change', async () => {
    await tempFs.createFiles({
      'package.json': serializeJson({ workspaces: ['packages/*'] }),
      'packages/alpha/package.json': serializeJson({
        name: '@fixture/alpha',
        description: 'Initial description',
        dependencies: { '@fixture/beta': '^1.0.0' },
      }),
      'packages/beta/package.json': serializeJson({ name: '@fixture/beta' }),
    });

    const before = runIndex(tempFs.tempDir);

    tempFs.writeFile(
      'packages/alpha/package.json',
      serializeJson({
        name: '@fixture/alpha',
        description: 'Updated description',
        dependencies: { '@fixture/beta': '^2.0.0', '@fixture/extra': '^1.0.0' },
      }),
    );

    expect(runIndex(tempFs.tempDir)).toBe(before);
  });

  it('should change output when a workspace package is added, renamed, or removed', async () => {
    await tempFs.createFiles({
      'package.json': serializeJson({ workspaces: ['packages/*'] }),
      'packages/alpha/package.json': serializeJson({ name: '@fixture/alpha' }),
    });

    const initial = runIndex(tempFs.tempDir);

    await tempFs.createFile('packages/beta/package.json', serializeJson({ name: '@fixture/beta' }));
    const afterAdd = runIndex(tempFs.tempDir);
    expect(afterAdd).not.toBe(initial);
    expect(afterAdd).toBe('packages/alpha:@fixture/alpha\npackages/beta:@fixture/beta\n');

    tempFs.writeFile('packages/beta/package.json', serializeJson({ name: '@fixture/beta-renamed' }));
    const afterRename = runIndex(tempFs.tempDir);
    expect(afterRename).not.toBe(afterAdd);
    expect(afterRename).toBe('packages/alpha:@fixture/alpha\npackages/beta:@fixture/beta-renamed\n');

    tempFs.removeFileSync('packages/beta/package.json');
    expect(runIndex(tempFs.tempDir)).toBe(initial);
  });

  it('should expand brace-expanded workspace patterns including exclusions', async () => {
    await tempFs.createFiles({
      'package.json': serializeJson({
        workspaces: ['packages/{consumer,dependency}/library', '!packages/{dependency}/library'],
      }),
      'packages/consumer/library/package.json': serializeJson({ name: '@fixture/consumer' }),
      'packages/dependency/library/package.json': serializeJson({ name: '@fixture/dependency' }),
      'packages/other/library/package.json': serializeJson({ name: '@fixture/other' }),
    });

    expect(runIndex(tempFs.tempDir)).toBe('packages/consumer/library:@fixture/consumer\n');
  });

  it('should invalidate when react-components dependencies or unstable exports change', async () => {
    await tempFs.createFiles({
      'package.json': serializeJson({ workspaces: ['packages/react-components/*'] }),
      'packages/react-components/react-components/package.json': serializeJson({
        name: '@fluentui/react-components',
        dependencies: { '@fluentui/react-button': '^9.0.0' },
      }),
      'packages/react-components/react-components/src/unstable/index.ts': "export * from '@fluentui/react-beta';\n",
    });

    const initial = runIndex(tempFs.tempDir);

    tempFs.writeFile(
      'packages/react-components/react-components/package.json',
      serializeJson({
        name: '@fluentui/react-components',
        dependencies: { '@fluentui/react-button': '^9.0.0', '@fluentui/react-badge': '^9.0.0' },
      }),
    );
    const afterDepsChange = runIndex(tempFs.tempDir);
    expect(afterDepsChange).not.toBe(initial);

    tempFs.writeFile(
      'packages/react-components/react-components/src/unstable/index.ts',
      "export * from '@fluentui/react-beta';\nexport * from '@fluentui/react-gamma';\n",
    );
    const afterUnstableChange = runIndex(tempFs.tempDir);
    expect(afterUnstableChange).not.toBe(afterDepsChange);
  });
});
