import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const { mergeVrScreenshots, parseArgs } = require(resolve(
  __dirname,
  '../../../.github/scripts/merge-vr-screenshots.js',
));

interface ShardFixture {
  name: string;
  partitionIndex: number;
  totalPartitions: number;
  expectedProjects: string[];
  filesByProject: Record<string, Record<string, string>>;
  manifestOverride?: Record<string, unknown>;
  omitManifest?: boolean;
}

function writeShardFixture(shardsDir: string, fixture: ShardFixture): void {
  const shardDir = join(shardsDir, fixture.name);
  mkdirSync(shardDir, { recursive: true });

  const manifestProjects: Record<string, { files: string[]; count: number }> = {};

  for (const [project, files] of Object.entries(fixture.filesByProject)) {
    const projectDir = join(shardDir, project);
    mkdirSync(projectDir, { recursive: true });
    const relPaths = Object.keys(files).sort();

    for (const relPath of relPaths) {
      const fullPath = join(projectDir, ...relPath.split('/'));
      mkdirSync(dirname(fullPath), { recursive: true });
      writeFileSync(fullPath, files[relPath]);
    }

    manifestProjects[project] = {
      files: relPaths,
      count: relPaths.length,
    };
  }

  if (!fixture.omitManifest) {
    const manifest = {
      partitionIndex: fixture.partitionIndex,
      totalPartitions: fixture.totalPartitions,
      expectedProjects: fixture.expectedProjects,
      projects: manifestProjects,
      ...fixture.manifestOverride,
    };
    writeFileSync(join(shardDir, 'shard-manifest.json'), JSON.stringify(manifest, null, 2));
  }
}

describe('merge-vr-screenshots', () => {
  let tempRoot: string;
  let shardsDir: string;
  let outputDir: string;
  let consoleInfoSpy: jest.SpyInstance;

  beforeEach(() => {
    tempRoot = mkdtempSync(join(tmpdir(), 'merge-vr-screenshots-'));
    shardsDir = join(tempRoot, 'shards');
    outputDir = join(tempRoot, 'merged');
    mkdirSync(shardsDir, { recursive: true });
    consoleInfoSpy = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  });

  afterEach(() => {
    consoleInfoSpy.mockRestore();
    rmSync(tempRoot, { recursive: true, force: true });
  });

  describe('planned PR partitions', () => {
    const projects = [
      'vr-tests-react-components',
      'vr-tests-react-components',
      'vr-tests-react-components',
      'vr-tests-react-components',
      'vr-tests',
      'vr-tests-web-components',
    ];

    function fixture(partitionIndex: number): ShardFixture {
      const project = projects[partitionIndex];
      return {
        name: `vrscreenshot-shard-${partitionIndex}`,
        partitionIndex,
        totalPartitions: 6,
        expectedProjects: [project],
        filesByProject: { [project]: { [`screenshot-${partitionIndex}.png`]: 'image' } },
      };
    }

    function merge(...indices: number[]) {
      const plannedPartitions = Object.fromEntries(indices.map(index => [index, [projects[index]]]));
      return mergeVrScreenshots({ shardsDir, outputDir, plannedPartitions });
    }

    it.each([[5], [4], [0, 1, 2, 3], [0, 1, 2, 3, 5], [4, 5]].map(indices => ({ indices })))(
      'preserves the original partition IDs for $indices',
      ({ indices }) => {
        for (const index of indices) {
          writeShardFixture(shardsDir, fixture(index));
        }
        const result = merge(...indices);
        expect(result.totalFiles).toBe(indices.length);
        expect(Object.keys(result.report).sort()).toEqual([...new Set(indices.map(index => projects[index]))].sort());
      },
    );

    it('writes an empty report without requiring a download or retaining prior output', () => {
      rmSync(shardsDir, { recursive: true });
      mkdirSync(outputDir);
      writeFileSync(join(outputDir, 'stale.png'), 'stale');
      expect(merge().totalFiles).toBe(0);
      expect(readFileSync(join(outputDir, 'screenshots-report.json'), 'utf8')).toBe('{}');
      expect(existsSync(join(outputDir, 'stale.png'))).toBe(false);
      expect(() => merge(5)).toThrow();
    });

    it('rejects missing, extra, and wrongly named artifacts, including unplanned output for an empty plan', () => {
      writeShardFixture(shardsDir, fixture(5));
      expect(() => merge(4, 5)).toThrow(/planned shard/i);
      expect(() => merge()).toThrow(/planned shard/i);
      expect(() => merge(4)).toThrow(/planned shard/i);
      writeShardFixture(shardsDir, fixture(4));
      expect(() => merge(5)).toThrow(/planned shard/i);
    });

    it.each<Partial<ShardFixture>>([
      { omitManifest: true },
      { partitionIndex: 4 },
      { totalPartitions: 7 },
      { expectedProjects: [] },
      { expectedProjects: ['vr-tests'] },
      { expectedProjects: [projects[5], projects[5]] },
      { filesByProject: { [projects[5]]: { 'empty.png': '' } } },
      { filesByProject: { [projects[5]]: { 'notes.txt': 'not a screenshot' } } },
      { filesByProject: { [projects[5]]: { 'ok.png': 'image' }, 'vr-tests': { 'extra.png': 'image' } } },
      { manifestOverride: { projects: { [projects[5]]: { files: ['../escape.png'], count: 1 } } } },
    ])('rejects inconsistent shard data: %j', overrides => {
      writeShardFixture(shardsDir, { ...fixture(5), ...overrides });
      expect(() => merge(5)).toThrow();
      expect(existsSync(outputDir)).toBe(false);
    });

    it('rejects extra project directories omitted from a manifest', () => {
      writeShardFixture(shardsDir, fixture(5));
      mkdirSync(join(shardsDir, fixture(5).name, 'extra'));
      expect(() => merge(5)).toThrow(/project/i);
    });

    it('rejects duplicate partition indices and collisions between planned React shards', () => {
      writeShardFixture(shardsDir, fixture(0));
      writeShardFixture(shardsDir, { ...fixture(1), partitionIndex: 0 });
      expect(() => merge(0, 1)).toThrow(/partitionIndex/);
      writeShardFixture(shardsDir, fixture(1));
      writeShardFixture(shardsDir, { ...fixture(2), filesByProject: fixture(1).filesByProject });
      expect(() => merge(0, 1, 2)).toThrow(/collision/i);
    });

    it('keeps strict contiguous baseline validation separate from PR planning', () => {
      const baseline = () => mergeVrScreenshots({ shardsDir, outputDir, expectedShards: 6, requireManifest: true });
      for (const index of [0, 1, 2, 3, 5]) {
        writeShardFixture(shardsDir, { ...fixture(index), name: `vrscreenshot-baseline-shard-${index}` });
      }
      expect(() => baseline()).toThrow(/Expected 6/);
      writeShardFixture(shardsDir, { ...fixture(4), name: 'vrscreenshot-baseline-shard-4' });
      expect(baseline().totalFiles).toBe(6);
      expect(() => merge(0, 1, 2, 3, 4, 5)).toThrow(/planned shard/i);
    });

    it('accepts explicit plans and rejects ambiguous or malformed CLI input', () => {
      const args = ['--shards-dir', shardsDir, '--output-dir', outputDir];
      expect(parseArgs([...args, '--planned-partitions', '{"4":["vr-tests"]}']).plannedPartitions).toEqual({
        4: ['vr-tests'],
      });
      expect(parseArgs([...args, '--allow-empty-plan']).plannedPartitions).toEqual({});
      for (const value of [
        'null',
        '[]',
        '{"1":[]}',
        '{"1":["../x"]}',
        '{"01":["x"]}',
        '{"6":["x"]}',
        '{"1":["x","x"]}',
        '{"1":["x"],"1":["x"]}',
      ]) {
        expect(() => parseArgs([...args, '--planned-partitions', value])).toThrow();
      }
      expect(() => parseArgs([...args, '--expected-shards', '6', '--planned-partitions', '{}'])).toThrow();
      expect(() => parseArgs([...args, '--allow-empty-plan', '--expected-shards', '6'])).toThrow();
    });
  });

  it('merges screenshots from multiple shards and writes screenshots-report.json and summary', () => {
    const summaryPath = join(tempRoot, 'summary.md');

    writeShardFixture(shardsDir, {
      name: 'shard-0',
      partitionIndex: 0,
      totalPartitions: 2,
      expectedProjects: ['vr-tests-react-components'],
      filesByProject: {
        'vr-tests-react-components': {
          'Button.default.png': 'png-a',
          'nested/Menu.open.png': 'png-b',
        },
      },
    });
    writeShardFixture(shardsDir, {
      name: 'shard-1',
      partitionIndex: 1,
      totalPartitions: 2,
      expectedProjects: ['vr-tests-react-components', 'vr-tests'],
      filesByProject: {
        'vr-tests-react-components': {
          'Input.focus.png': 'png-c',
        },
        'vr-tests': {
          'DetailsList.png': 'png-d',
        },
      },
    });

    const result = mergeVrScreenshots({
      shardsDir,
      outputDir,
      expectedShards: 2,
      requireManifest: true,
      summaryPath,
    });

    expect(result.totalFiles).toBe(4);
    expect(result.collisions).toEqual([]);
    expect(result.projectTotals).toEqual({
      'vr-tests': 1,
      'vr-tests-react-components': 3,
    });
    expect(JSON.parse(readFileSync(join(outputDir, 'screenshots-report.json'), 'utf-8'))).toEqual({
      'vr-tests': { path: 'vr-tests' },
      'vr-tests-react-components': { path: 'vr-tests-react-components' },
    });
    expect(readFileSync(join(outputDir, 'vr-tests-react-components', 'Button.default.png'), 'utf-8')).toBe('png-a');
    expect(readFileSync(join(outputDir, 'vr-tests-react-components', 'nested', 'Menu.open.png'), 'utf-8')).toBe(
      'png-b',
    );
    expect(readFileSync(join(outputDir, 'vr-tests', 'DetailsList.png'), 'utf-8')).toBe('png-d');
    expect(readFileSync(summaryPath, 'utf-8')).toContain('Total screenshots: **4**');
  });

  it('allows intentionally empty shards when expectedProjects is empty', () => {
    writeShardFixture(shardsDir, {
      name: 'shard-0',
      partitionIndex: 0,
      totalPartitions: 2,
      expectedProjects: [],
      filesByProject: {},
    });
    writeShardFixture(shardsDir, {
      name: 'shard-1',
      partitionIndex: 1,
      totalPartitions: 2,
      expectedProjects: [],
      filesByProject: {},
    });

    const result = mergeVrScreenshots({
      shardsDir,
      outputDir,
      expectedShards: 2,
      requireManifest: true,
    });

    expect(result.totalFiles).toBe(0);
    expect(result.report).toEqual({});
    expect(JSON.parse(readFileSync(join(outputDir, 'screenshots-report.json'), 'utf-8'))).toEqual({});
  });

  it('rejects duplicate screenshot filenames across shards', () => {
    const summaryPath = join(tempRoot, 'summary.md');

    writeShardFixture(shardsDir, {
      name: 'shard-0',
      partitionIndex: 0,
      totalPartitions: 2,
      expectedProjects: ['vr-tests-react-components'],
      filesByProject: {
        'vr-tests-react-components': { 'Button.png': 'a' },
      },
    });
    writeShardFixture(shardsDir, {
      name: 'shard-1',
      partitionIndex: 1,
      totalPartitions: 2,
      expectedProjects: ['vr-tests-react-components'],
      filesByProject: {
        'vr-tests-react-components': { 'Button.png': 'b' },
      },
    });

    expect(() =>
      mergeVrScreenshots({
        shardsDir,
        outputDir,
        expectedShards: 2,
        requireManifest: true,
        summaryPath,
      }),
    ).toThrow(/duplicate VR screenshot filename collision/i);
    expect(readFileSync(summaryPath, 'utf-8')).toContain('Button.png');
  });

  it('rejects duplicate partition indices across shards', () => {
    writeShardFixture(shardsDir, {
      name: 'shard-a',
      partitionIndex: 0,
      totalPartitions: 2,
      expectedProjects: [],
      filesByProject: {},
    });
    writeShardFixture(shardsDir, {
      name: 'shard-b',
      partitionIndex: 0,
      totalPartitions: 2,
      expectedProjects: [],
      filesByProject: {},
    });

    expect(() =>
      mergeVrScreenshots({
        shardsDir,
        outputDir,
        expectedShards: 2,
        requireManifest: true,
      }),
    ).toThrow(/Duplicate shard partitionIndex 0/);
  });

  it('rejects missing partition indices when totalPartitions exceeds found shards', () => {
    writeShardFixture(shardsDir, {
      name: 'shard-0',
      partitionIndex: 0,
      totalPartitions: 3,
      expectedProjects: [],
      filesByProject: {},
    });
    writeShardFixture(shardsDir, {
      name: 'shard-2',
      partitionIndex: 2,
      totalPartitions: 3,
      expectedProjects: [],
      filesByProject: {},
    });

    expect(() =>
      mergeVrScreenshots({
        shardsDir,
        outputDir,
        requireManifest: true,
      }),
    ).toThrow(/Missing expected shard partitionIndex\(es\): \[1\]/);
  });

  it('rejects manifest/disk mismatches when files on disk differ from manifest entries', () => {
    writeShardFixture(shardsDir, {
      name: 'shard-0',
      partitionIndex: 0,
      totalPartitions: 1,
      expectedProjects: ['vr-tests-react-components'],
      filesByProject: {
        'vr-tests-react-components': { 'Button.png': 'png-a' },
      },
    });
    // Add an untracked PNG on disk that was not declared in shard-manifest.json
    writeFileSync(join(shardsDir, 'shard-0', 'vr-tests-react-components', 'Extra.png'), 'png-extra');

    expect(() =>
      mergeVrScreenshots({
        shardsDir,
        outputDir,
        expectedShards: 1,
        requireManifest: true,
      }),
    ).toThrow(/Files on disk do not match shard-manifest\.json/);
  });

  it('rejects a shard whose expectedProject produced zero PNG screenshots', () => {
    writeShardFixture(shardsDir, {
      name: 'shard-0',
      partitionIndex: 0,
      totalPartitions: 1,
      expectedProjects: ['vr-tests-react-components'],
      filesByProject: {
        'vr-tests-react-components': { 'notes.txt': 'not a png' },
      },
    });

    expect(() =>
      mergeVrScreenshots({
        shardsDir,
        outputDir,
        expectedShards: 1,
        requireManifest: true,
      }),
    ).toThrow(/produced 0 screenshots for: \[vr-tests-react-components\]/);
  });

  it('rejects missing shard-manifest.json when manifests are required', () => {
    writeShardFixture(shardsDir, {
      name: 'shard-0',
      partitionIndex: 0,
      totalPartitions: 1,
      expectedProjects: [],
      filesByProject: {
        'vr-tests-react-components': { 'Button.png': 'png-a' },
      },
      omitManifest: true,
    });

    expect(() =>
      mergeVrScreenshots({
        shardsDir,
        outputDir,
        expectedShards: 1,
        requireManifest: true,
      }),
    ).toThrow(/Missing required shard-manifest\.json/);
  });

  it('rejects equal or overlapping shardsDir and outputDir without deleting source screenshots', () => {
    writeShardFixture(shardsDir, {
      name: 'shard-0',
      partitionIndex: 0,
      totalPartitions: 1,
      expectedProjects: ['vr-tests-react-components'],
      filesByProject: {
        'vr-tests-react-components': { 'Button.png': 'png-a' },
      },
    });

    const sourcePng = join(shardsDir, 'shard-0', 'vr-tests-react-components', 'Button.png');

    expect(() => mergeVrScreenshots({ shardsDir, outputDir: shardsDir, expectedShards: 1 })).toThrow(
      /must not equal or overlap/,
    );
    expect(() => mergeVrScreenshots({ shardsDir, outputDir: tempRoot, expectedShards: 1 })).toThrow(
      /must not equal or overlap/,
    );
    expect(() =>
      mergeVrScreenshots({ shardsDir, outputDir: join(shardsDir, 'nested-out'), expectedShards: 1 }),
    ).toThrow(/must not equal or overlap/);

    const symlinkParent = join(tempRoot, 'alias-root');
    symlinkSync(tempRoot, symlinkParent, 'dir');
    const symlinkShards = join(tempRoot, 'alias-shards');
    symlinkSync(shardsDir, symlinkShards, 'dir');

    expect(() => mergeVrScreenshots({ shardsDir, outputDir: symlinkShards, expectedShards: 1 })).toThrow(
      /must not equal or overlap/,
    );
    expect(() =>
      mergeVrScreenshots({ shardsDir, outputDir: join(symlinkParent, 'shards'), expectedShards: 1 }),
    ).toThrow(/must not equal or overlap/);
    expect(() =>
      mergeVrScreenshots({ shardsDir, outputDir: join(symlinkShards, 'nested-out'), expectedShards: 1 }),
    ).toThrow(/must not equal or overlap/);
    expect(existsSync(sourcePng)).toBe(true);
  });

  it('rejects traversal and separator project names in shard manifests and report fallbacks before copying', () => {
    const escapedTarget = join(tempRoot, 'pwned');
    const shardDir = join(shardsDir, 'shard-0');
    mkdirSync(shardDir, { recursive: true });

    // Manifest with ".." pointing to parent of outputDir
    writeFileSync(join(shardsDir, 'escape.png'), 'png-escape');
    writeFileSync(
      join(shardDir, 'shard-manifest.json'),
      JSON.stringify({
        partitionIndex: 0,
        totalPartitions: 1,
        expectedProjects: ['..'],
        projects: {
          '..': { files: ['escape.png'], count: 1 },
        },
      }),
    );

    expect(() =>
      mergeVrScreenshots({
        shardsDir,
        outputDir,
        expectedShards: 1,
        requireManifest: true,
      }),
    ).toThrow(/Unsafe project name "\.\."/);
    expect(existsSync(join(tempRoot, 'escape.png'))).toBe(false);

    // Manifest with "../pwned" targeting sibling of outputDir
    writeFileSync(
      join(shardDir, 'shard-manifest.json'),
      JSON.stringify({
        partitionIndex: 0,
        totalPartitions: 1,
        expectedProjects: ['../pwned'],
        projects: {
          '../pwned': { files: ['Button.png'], count: 1 },
        },
      }),
    );

    expect(() =>
      mergeVrScreenshots({
        shardsDir,
        outputDir,
        expectedShards: 1,
        requireManifest: true,
      }),
    ).toThrow(/Unsafe project name "\.\.\/pwned"/);
    expect(existsSync(escapedTarget)).toBe(false);

    // Non-manifest screenshots-report.json fallback with traversal project name
    rmSync(join(shardDir, 'shard-manifest.json'));
    writeFileSync(
      join(shardDir, 'screenshots-report.json'),
      JSON.stringify({
        '../pwned': { path: '../pwned' },
      }),
    );

    expect(() =>
      mergeVrScreenshots({
        shardsDir,
        outputDir,
        requireManifest: false,
      }),
    ).toThrow(/Unsafe project name "\.\.\/pwned"/);
    expect(existsSync(escapedTarget)).toBe(false);
  });

  it('rejects project-directory symlinks escaping the shard or aliasing outputDir without deleting outputDir', () => {
    const outsideDir = join(tempRoot, 'outside');
    const shardDir = join(shardsDir, 'shard-0');
    mkdirSync(shardDir, { recursive: true });
    mkdirSync(outsideDir, { recursive: true });
    mkdirSync(outputDir, { recursive: true });

    // Case 1: project directory is a symlink pointing outside the shard (even with requireManifest: true)
    writeFileSync(join(outsideDir, 'private.png'), 'secret-data');
    symlinkSync(outsideDir, join(shardDir, 'vr-tests'));
    writeFileSync(
      join(shardDir, 'shard-manifest.json'),
      JSON.stringify({
        partitionIndex: 0,
        totalPartitions: 1,
        expectedProjects: ['vr-tests'],
        projects: {
          'vr-tests': { files: ['private.png'], count: 1 },
        },
      }),
    );

    expect(() =>
      mergeVrScreenshots({
        shardsDir,
        outputDir,
        expectedShards: 1,
        requireManifest: true,
      }),
    ).toThrow(/Canonical path .* escapes base directory/);
    expect(existsSync(join(outputDir, 'vr-tests', 'private.png'))).toBe(false);

    // Case 2: project directory is a symlink aliasing outputDir — must reject BEFORE rmSync(outputDir)
    rmSync(join(shardDir, 'vr-tests'));
    const existingOutputFile = join(outputDir, 'keep.png');
    writeFileSync(existingOutputFile, 'do-not-delete');
    symlinkSync(outputDir, join(shardDir, 'vr-tests'));
    writeFileSync(
      join(shardDir, 'shard-manifest.json'),
      JSON.stringify({
        partitionIndex: 0,
        totalPartitions: 1,
        expectedProjects: ['vr-tests'],
        projects: {
          'vr-tests': { files: ['keep.png'], count: 1 },
        },
      }),
    );

    expect(() =>
      mergeVrScreenshots({
        shardsDir,
        outputDir,
        expectedShards: 1,
        requireManifest: true,
      }),
    ).toThrow(/Canonical path .* escapes base directory|must not equal or overlap/);
    expect(existsSync(existingOutputFile)).toBe(true);
    expect(readFileSync(existingOutputFile, 'utf-8')).toBe('do-not-delete');
  });

  it('parses CLI arguments and rejects invalid invocations', () => {
    expect(
      parseArgs(['--shards-dir', '/tmp/s', '--output-dir', '/tmp/o', '--expected-shards', '4', '--require-manifest']),
    ).toEqual({
      shardsDir: '/tmp/s',
      outputDir: '/tmp/o',
      expectedShards: 4,
      requireManifest: true,
    });

    expect(() => parseArgs(['--shards-dir', '/tmp/s'])).toThrow(/Usage:/);
    expect(() => parseArgs(['--shards-dir', '/tmp/s', '--output-dir', '/tmp/o', '--expected-shards', '0'])).toThrow(
      /Invalid --expected-shards/,
    );
  });
});
