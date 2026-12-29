import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix, win32 } from 'node:path';

import { prepareReport } from './report';
import { reporterFileNames, rootReportName } from './shared';
import type { Report, RootReport } from './types';
import * as utils from './utils';

jest.mock('./utils', () => ({ findGitRoot: jest.fn() }));

describe('report file discovery', () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'vrt [discovery] '));
    jest.mocked(utils.findGitRoot).mockReturnValue(root);
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    rmSync(root, { recursive: true, force: true });
  });

  function writeReport(project: string) {
    const outputPath = join(root, project, 'dist/vrt');
    mkdirSync(join(outputPath, 'baseline'), { recursive: true });
    writeFileSync(join(outputPath, 'baseline', 'Button [primary].png'), 'baseline');
    writeFileSync(join(outputPath, reporterFileNames.markdown), project);
    const report: Report = {
      metadata: {
        project: { name: `@proj/${project}`, root: project },
        paths: {
          outputPath,
          baselineDir: join(project, 'src/__snapshots__'),
          actualDir: join(outputPath, 'actual'),
          outputBaselineDir: join(outputPath, 'baseline'),
          diffDir: join(outputPath, 'diff'),
        },
      },
      results: [],
    };
    writeFileSync(join(outputPath, reporterFileNames.json), JSON.stringify(report));
  }

  it.each([
    ['POSIX', posix.join('**', 'dist', 'vrt', reporterFileNames.json)],
    ['Windows', win32.join('**', 'dist', 'vrt', reporterFileNames.json)],
  ])('copies the same baseline files with %s separators', async (_platform, pattern) => {
    writeReport('project-a');
    writeReport('project-b');
    writeReport('.hidden');

    await prepareReport(pattern, 'combined');

    const reports: RootReport = JSON.parse(readFileSync(join(root, 'combined', rootReportName), 'utf-8'));
    expect(Object.keys(reports).sort()).toEqual(['@proj/project-a', '@proj/project-b']);
    for (const project of ['project-a', 'project-b']) {
      expect(readdirSync(join(root, 'combined', project, 'baseline'))).toEqual(['Button [primary].png']);
      expect(readFileSync(join(root, 'combined', project, 'baseline', 'Button [primary].png'), 'utf-8')).toBe(
        'baseline',
      );
    }
  });

  it('creates an empty report when no files match', async () => {
    await prepareReport('**/missing.json', 'combined');
    expect(JSON.parse(readFileSync(join(root, 'combined', rootReportName), 'utf-8'))).toEqual({});
  });

  it('rejects malformed reports', async () => {
    writeFileSync(join(root, reporterFileNames.json), 'invalid JSON');
    await expect(prepareReport(reporterFileNames.json, 'combined')).rejects.toThrow(SyntaxError);
  });
});
