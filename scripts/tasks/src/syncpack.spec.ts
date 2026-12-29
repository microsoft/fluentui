import { spawnSync } from 'child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const config = require('../../../syncpack.config.js');

describe('dependency version matching', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'syncpack-matching-'));
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  describe.each([
    { mode: 'plain', extraArgs: [] },
    { mode: 'CI', extraArgs: ['--dependency-types', 'prod,dev'] },
  ])('$mode invocation', ({ extraArgs }) => {
    it.each([
      ['accepted exclusions', '^1.0.0', '^1.0.0', 0],
      ['production mismatch', '^2.0.0', '^1.0.0', 1],
      ['development mismatch', '^1.0.0', '^2.0.0', 1],
      ['range mismatch', '~1.0.0', '^1.0.0', 1],
    ])('%s', (_, productionVersion, developmentVersion, expectedStatus) => {
      const write = (file: string, value: object) => {
        writeFileSync(join(directory, file), JSON.stringify(value));
      };
      mkdirSync(join(directory, 'packages', 'a'), { recursive: true });
      mkdirSync(join(directory, 'excluded'));
      write('syncpack.config.json', config);
      write('package.json', {
        name: '@fluentui/fluentui-repo',
        version: '1.0.0',
        dependencies: { sample: '^1.0.0', glob: '14.0.9' },
        devDependencies: { external: '^1.0.0', '@fluentui/shared': '*' },
        peerDependencies: { sample: '^98.0.0' },
        resolutions: { sample: '^97.0.0' },
      });
      write('packages/a/package.json', {
        name: '@fluentui/a',
        version: '1.0.0',
        dependencies: { sample: productionVersion, glob: '7.2.3' },
        devDependencies: { external: developmentVersion, '@fluentui/shared': '>9.0.0-alpha' },
        peerDependencies: { sample: '^99.0.0' },
        resolutions: { sample: '^96.0.0' },
      });
      write('excluded/package.json', {
        name: '@fluentui/excluded',
        dependencies: { sample: '^99.0.0' },
      });

      const result = spawnSync(
        process.execPath,
        [require.resolve('syncpack/index.cjs'), 'lint', '--config', 'syncpack.config.json', ...extraArgs, '--no-ansi'],
        { cwd: directory, encoding: 'utf8' },
      );

      expect(result.error).toBeUndefined();
      expect(result.status).toBe(expectedStatus);
      if (expectedStatus === 1) {
        expect(result.stdout + result.stderr).toContain(productionVersion === '^1.0.0' ? 'external' : 'sample');
      } else {
        expect(result.stdout + result.stderr).toContain('No issues found');
      }
    });
  });
});
