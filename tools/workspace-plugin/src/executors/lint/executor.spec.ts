import { type ExecutorContext, type TaskGraph } from '@nx/devkit';
import { mkdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { batchLint } from './batch-executor';
import {
  type BatchTaskDescriptor,
  bucketEslintResultsByTask,
  buildStandaloneEslintArgs,
  canBatchTask,
  evaluateTaskEslintResults,
  partitionBatchTasks,
  resolveBatchConcurrency,
  resolveEslintBin,
  shouldPassV10ConfigLookupFlag,
  spawnEslintProcess,
} from './shared';

jest.mock('./shared', () => {
  const actual = jest.requireActual('./shared');
  return {
    ...actual,
    spawnEslintProcess: jest.fn(),
  };
});

const mockedSpawn = spawnEslintProcess as jest.MockedFunction<typeof spawnEslintProcess>;

describe('Lint Batch Executor', () => {
  let root: string;

  beforeEach(() => {
    jest.resetAllMocks();
    root = join(tmpdir(), `fluent-lint-batch-test-${Date.now()}-${Math.random().toString(16).slice(2)}`);
    mkdirSync(join(root, 'node_modules', 'eslint'), { recursive: true });
    writeFileSync(join(root, 'node_modules', 'eslint', 'package.json'), JSON.stringify({ version: '9.31.0' }));
    for (const pkg of ['pkg-a', 'pkg-b', 'pkg-c']) {
      mkdirSync(join(root, 'packages/react-components', pkg, 'library/src'), { recursive: true });
      writeFileSync(join(root, 'packages/react-components', pkg, 'library/eslint.config.cjs'), 'module.exports = [];');
      writeFileSync(join(root, 'packages/react-components', pkg, 'library/src/index.ts'), 'export const x = 1;\n');
    }
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('resolves eslint JS entrypoint instead of platform .cmd shims and executes it via process.execPath', async () => {
    const binPath = resolveEslintBin(root);
    expect(binPath).toBe(join(root, 'node_modules', 'eslint', 'bin', 'eslint.js'));

    const actualShared = jest.requireActual('./shared') as typeof import('./shared');
    const stubScript = join(root, 'node_modules', 'eslint', 'bin', 'eslint.js');
    mkdirSync(join(root, 'node_modules', 'eslint', 'bin'), { recursive: true });
    writeFileSync(stubScript, 'process.stdout.write(JSON.stringify(process.argv.slice(2)));\n');

    const res = await actualShared.spawnEslintProcess(binPath, ['--version'], root, 'capture');
    expect(res.exitCode).toBe(0);
    expect(res.stdout).toBe('["--version"]');
  });

  it('passes v10_config_lookup_from_file only on ESLint 9 (or unknown) and omits it on ESLint 10+', () => {
    expect(shouldPassV10ConfigLookupFlag(9)).toBe(true);
    expect(shouldPassV10ConfigLookupFlag(null)).toBe(true);
    expect(shouldPassV10ConfigLookupFlag(10)).toBe(false);
    expect(shouldPassV10ConfigLookupFlag(11)).toBe(false);
  });

  it('partitions tasks into bounded chunks respecting maxBatchSize and balancing by fileCount', () => {
    const descriptors: BatchTaskDescriptor[] = [
      { taskId: 'a:lint', projectName: 'a', projectRoot: 'a', options: {}, fileCount: 100 },
      { taskId: 'b:lint', projectName: 'b', projectRoot: 'b', options: {}, fileCount: 80 },
      { taskId: 'c:lint', projectName: 'c', projectRoot: 'c', options: {}, fileCount: 60 },
      { taskId: 'd:lint', projectName: 'd', projectRoot: 'd', options: {}, fileCount: 40 },
      { taskId: 'e:lint', projectName: 'e', projectRoot: 'e', options: {}, fileCount: 20 },
      { taskId: 'f:lint', projectName: 'f', projectRoot: 'f', options: {}, fileCount: 10 },
      { taskId: 'g:lint', projectName: 'g', projectRoot: 'g', options: {}, fileCount: 5 },
    ];

    const chunks = partitionBatchTasks(descriptors, 3, 2);
    expect(chunks.length).toBe(3);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(3);
    }
    const flattened = chunks
      .flat()
      .map(d => d.taskId)
      .sort();
    expect(flattened).toEqual(['a:lint', 'b:lint', 'c:lint', 'd:lint', 'e:lint', 'f:lint', 'g:lint']);

    // Small batches (e.g. 4 tasks with maxBatchSize=5, concurrency=3) amortize startup into 2x2 instead of 1-project chunks.
    const smallChunks = partitionBatchTasks(descriptors.slice(0, 4), 5, 3);
    expect(smallChunks.map(c => c.length)).toEqual([2, 2]);
  });

  it('rejects batching when --fix, outputFile, format, unparsed args, or packageDir are present', () => {
    const projRoot = 'packages/react-components/pkg-a/library';
    expect(canBatchTask(root, projRoot, {})).toBe(true);
    expect(canBatchTask(root, projRoot, { fix: true })).toBe(false);
    expect(canBatchTask(root, projRoot, { outputFile: 'report.json' })).toBe(false);
    expect(canBatchTask(root, projRoot, { format: 'unix' })).toBe(false);
    expect(canBatchTask(root, projRoot, { __unparsed__: ['--cache'] })).toBe(false);

    writeFileSync(join(root, projRoot, 'eslint.config.cjs'), "module.exports = [{ rules: { packageDir: ['.'] } }];");
    expect(canBatchTask(root, projRoot, {})).toBe(false);
  });

  it('isolates per-project failures and max-warnings inside a single batched ESLint invocation', async () => {
    const fileA = join(root, 'packages/react-components/pkg-a/library/src/index.ts');
    const fileB = join(root, 'packages/react-components/pkg-b/library/src/index.ts');
    const fileC = join(root, 'packages/react-components/pkg-c/library/src/index.ts');

    mockedSpawn.mockResolvedValueOnce({
      exitCode: 1,
      stdout: JSON.stringify([
        { filePath: fileA, messages: [], errorCount: 0, warningCount: 0 },
        {
          filePath: fileB,
          messages: [
            { ruleId: 'no-console', severity: 2, message: 'Unexpected console statement.', line: 1, column: 1 },
          ],
          errorCount: 1,
          warningCount: 0,
        },
        {
          filePath: fileC,
          messages: [{ ruleId: 'prefer-const', severity: 1, message: 'Use const.', line: 1, column: 7 }],
          errorCount: 0,
          warningCount: 1,
        },
      ]),
      stderr: 'NX Falling back to ts-node for local plugin compilation\n',
    });

    const taskGraph: TaskGraph = {
      roots: ['pkg-a:lint', 'pkg-b:lint', 'pkg-c:lint'],
      dependencies: { 'pkg-a:lint': [], 'pkg-b:lint': [], 'pkg-c:lint': [] },
      continuousDependencies: {},
      tasks: {
        'pkg-a:lint': {
          id: 'pkg-a:lint',
          target: { project: 'pkg-a', target: 'lint' },
          overrides: {},
          outputs: [],
          parallelism: true,
        },
        'pkg-b:lint': {
          id: 'pkg-b:lint',
          target: { project: 'pkg-b', target: 'lint' },
          overrides: {},
          outputs: [],
          parallelism: true,
        },
        'pkg-c:lint': {
          id: 'pkg-c:lint',
          target: { project: 'pkg-c', target: 'lint' },
          overrides: {},
          outputs: [],
          parallelism: true,
        },
      },
    };

    const context: ExecutorContext = {
      root,
      cwd: root,
      isVerbose: false,
      nxJsonConfiguration: {},
      projectGraph: { nodes: {}, dependencies: {} },
      projectsConfigurations: {
        version: 2,
        projects: {
          'pkg-a': { root: 'packages/react-components/pkg-a/library' },
          'pkg-b': { root: 'packages/react-components/pkg-b/library' },
          'pkg-c': { root: 'packages/react-components/pkg-c/library' },
        },
      },
    };

    const results: Record<string, { success: boolean; terminalOutput: string }> = {};
    for await (const item of batchLint(
      taskGraph,
      {
        'pkg-a:lint': { lintTargets: ['src'] },
        'pkg-b:lint': { lintTargets: ['src'] },
        'pkg-c:lint': { lintTargets: ['src'], maxWarnings: 0 },
      },
      { maxBatchSize: 5, batchConcurrency: 1 },
      context,
    )) {
      results[item.task] = { success: item.result.success, terminalOutput: item.result.terminalOutput };
    }

    expect(mockedSpawn).toHaveBeenCalledTimes(1);
    expect(mockedSpawn.mock.calls[0][1]).toEqual(
      expect.arrayContaining(['--flag', 'v10_config_lookup_from_file', '--format', 'json']),
    );
    expect(results['pkg-a:lint'].success).toBe(true);
    expect(results['pkg-a:lint'].terminalOutput).toBe('');
    expect(results['pkg-b:lint'].success).toBe(false);
    expect(results['pkg-b:lint'].terminalOutput).toContain('no-console');
    expect(results['pkg-b:lint'].terminalOutput).not.toContain('prefer-const');
    expect(results['pkg-c:lint'].success).toBe(false);
    expect(results['pkg-c:lint'].terminalOutput).toContain('too many warnings (maximum: 0)');
  });

  it('falls back to isolated per-task execution if a batched ESLint invocation crashes with exit code 2', async () => {
    mockedSpawn
      .mockResolvedValueOnce({ exitCode: 2, stdout: '', stderr: 'SyntaxError in eslint.config.cjs' })
      .mockResolvedValueOnce({ exitCode: 0, stdout: '', stderr: '' })
      .mockResolvedValueOnce({ exitCode: 2, stdout: '', stderr: 'SyntaxError in pkg-b config' });

    const taskGraph: TaskGraph = {
      roots: ['pkg-a:lint', 'pkg-b:lint'],
      dependencies: { 'pkg-a:lint': [], 'pkg-b:lint': [] },
      continuousDependencies: {},
      tasks: {
        'pkg-a:lint': {
          id: 'pkg-a:lint',
          target: { project: 'pkg-a', target: 'lint' },
          overrides: {},
          outputs: [],
          parallelism: true,
        },
        'pkg-b:lint': {
          id: 'pkg-b:lint',
          target: { project: 'pkg-b', target: 'lint' },
          overrides: {},
          outputs: [],
          parallelism: true,
        },
      },
    };

    const context: ExecutorContext = {
      root,
      cwd: root,
      isVerbose: false,
      nxJsonConfiguration: {},
      projectGraph: { nodes: {}, dependencies: {} },
      projectsConfigurations: {
        version: 2,
        projects: {
          'pkg-a': { root: 'packages/react-components/pkg-a/library' },
          'pkg-b': { root: 'packages/react-components/pkg-b/library' },
        },
      },
    };

    const results: Record<string, boolean> = {};
    for await (const item of batchLint(
      taskGraph,
      { 'pkg-a:lint': {}, 'pkg-b:lint': {} },
      { maxBatchSize: 5, batchConcurrency: 1 },
      context,
    )) {
      results[item.task] = item.result.success;
    }

    expect(mockedSpawn).toHaveBeenCalledTimes(3);
    expect(results['pkg-a:lint']).toBe(true);
    expect(results['pkg-b:lint']).toBe(false);
  });

  it('buckets results strictly by path boundary so pkg-a does not swallow pkg-a-extra', () => {
    const tasks: BatchTaskDescriptor[] = [
      { taskId: 'a:lint', projectName: 'a', projectRoot: 'packages/react-components/pkg-a', options: {}, fileCount: 1 },
      {
        taskId: 'a-extra:lint',
        projectName: 'a-extra',
        projectRoot: 'packages/react-components/pkg-a-extra',
        options: {},
        fileCount: 1,
      },
    ];
    const bucketed = bucketEslintResultsByTask(root, tasks, [
      {
        filePath: join(root, 'packages/react-components/pkg-a-extra/src/index.ts'),
        messages: [],
        errorCount: 0,
        warningCount: 0,
      },
    ]);
    expect(bucketed.get('a:lint')).toHaveLength(0);
    expect(bucketed.get('a-extra:lint')).toHaveLength(1);
    expect(evaluateTaskEslintResults(root, tasks[1], bucketed.get('a-extra:lint')!).success).toBe(true);
  });

  it('routes quiet tasks to standalone execution so ESLint native --quiet semantics are preserved', async () => {
    mockedSpawn
      .mockResolvedValueOnce({ exitCode: 0, stdout: '', stderr: '' })
      .mockResolvedValueOnce({ exitCode: 0, stdout: '', stderr: '' });

    const taskGraph: TaskGraph = {
      roots: ['pkg-a:lint', 'pkg-b:lint'],
      dependencies: { 'pkg-a:lint': [], 'pkg-b:lint': [] },
      continuousDependencies: {},
      tasks: {
        'pkg-a:lint': {
          id: 'pkg-a:lint',
          target: { project: 'pkg-a', target: 'lint' },
          overrides: {},
          outputs: [],
          parallelism: true,
        },
        'pkg-b:lint': {
          id: 'pkg-b:lint',
          target: { project: 'pkg-b', target: 'lint' },
          overrides: {},
          outputs: [],
          parallelism: true,
        },
      },
    };
    const context: ExecutorContext = {
      root,
      cwd: root,
      isVerbose: false,
      nxJsonConfiguration: {},
      projectGraph: { nodes: {}, dependencies: {} },
      projectsConfigurations: {
        version: 2,
        projects: {
          'pkg-a': { root: 'packages/react-components/pkg-a/library' },
          'pkg-b': { root: 'packages/react-components/pkg-b/library' },
        },
      },
    };

    const results: Record<string, boolean> = {};
    for await (const item of batchLint(
      taskGraph,
      {
        'pkg-a:lint': { quiet: true },
        'pkg-b:lint': { quiet: true, maxWarnings: 0 },
      },
      { maxBatchSize: 5, batchConcurrency: 1 },
      context,
    )) {
      results[item.task] = item.result.success;
    }

    expect(mockedSpawn).toHaveBeenCalledTimes(2);
    expect(mockedSpawn.mock.calls[0][1]).toEqual(['--quiet', 'src']);
    expect(mockedSpawn.mock.calls[1][1]).toEqual(['--quiet', '--max-warnings', '0', 'src']);
    expect(results['pkg-a:lint']).toBe(true);
    expect(results['pkg-b:lint']).toBe(true);
  });

  it('falls back to isolated standalone execution when batched spawn rejects', async () => {
    mockedSpawn
      .mockRejectedValueOnce(new Error('spawn E2BIG'))
      .mockResolvedValueOnce({ exitCode: 0, stdout: '', stderr: '' })
      .mockResolvedValueOnce({ exitCode: 0, stdout: '', stderr: '' });

    const taskGraph: TaskGraph = {
      roots: ['pkg-a:lint', 'pkg-b:lint'],
      dependencies: { 'pkg-a:lint': [], 'pkg-b:lint': [] },
      continuousDependencies: {},
      tasks: {
        'pkg-a:lint': {
          id: 'pkg-a:lint',
          target: { project: 'pkg-a', target: 'lint' },
          overrides: {},
          outputs: [],
          parallelism: true,
        },
        'pkg-b:lint': {
          id: 'pkg-b:lint',
          target: { project: 'pkg-b', target: 'lint' },
          overrides: {},
          outputs: [],
          parallelism: true,
        },
      },
    };
    const context: ExecutorContext = {
      root,
      cwd: root,
      isVerbose: false,
      nxJsonConfiguration: {},
      projectGraph: { nodes: {}, dependencies: {} },
      projectsConfigurations: {
        version: 2,
        projects: {
          'pkg-a': { root: 'packages/react-components/pkg-a/library' },
          'pkg-b': { root: 'packages/react-components/pkg-b/library' },
        },
      },
    };

    const results: Record<string, boolean> = {};
    for await (const item of batchLint(taskGraph, { 'pkg-a:lint': {}, 'pkg-b:lint': {} }, {}, context)) {
      results[item.task] = item.result.success;
    }

    expect(mockedSpawn).toHaveBeenCalledTimes(3);
    expect(results['pkg-a:lint']).toBe(true);
    expect(results['pkg-b:lint']).toBe(true);
  });

  it('reads per-task maxBatchSize from inputs and clamps batchConcurrency overrides and env vars', async () => {
    const prevEnv = process.env.FLUENT_ESLINT_BATCH_CONCURRENCY;
    try {
      process.env.FLUENT_ESLINT_BATCH_CONCURRENCY = '12';
      expect(resolveBatchConcurrency()).toBe(3);
      delete process.env.FLUENT_ESLINT_BATCH_CONCURRENCY;
      expect(resolveBatchConcurrency(8)).toBe(3);
      expect(resolveBatchConcurrency(2)).toBe(2);
    } finally {
      if (prevEnv === undefined) {
        delete process.env.FLUENT_ESLINT_BATCH_CONCURRENCY;
      } else {
        process.env.FLUENT_ESLINT_BATCH_CONCURRENCY = prevEnv;
      }
    }

    // Per-task maxBatchSize: 1 forces standalone execution per task even without overrides.
    mockedSpawn
      .mockResolvedValueOnce({ exitCode: 0, stdout: '', stderr: '' })
      .mockResolvedValueOnce({ exitCode: 0, stdout: '', stderr: '' });

    const taskGraph: TaskGraph = {
      roots: ['pkg-a:lint', 'pkg-b:lint'],
      dependencies: { 'pkg-a:lint': [], 'pkg-b:lint': [] },
      continuousDependencies: {},
      tasks: {
        'pkg-a:lint': {
          id: 'pkg-a:lint',
          target: { project: 'pkg-a', target: 'lint' },
          overrides: {},
          outputs: [],
          parallelism: true,
        },
        'pkg-b:lint': {
          id: 'pkg-b:lint',
          target: { project: 'pkg-b', target: 'lint' },
          overrides: {},
          outputs: [],
          parallelism: true,
        },
      },
    };
    const context: ExecutorContext = {
      root,
      cwd: root,
      isVerbose: false,
      nxJsonConfiguration: {},
      projectGraph: { nodes: {}, dependencies: {} },
      projectsConfigurations: {
        version: 2,
        projects: {
          'pkg-a': { root: 'packages/react-components/pkg-a/library' },
          'pkg-b': { root: 'packages/react-components/pkg-b/library' },
        },
      },
    };

    for await (const _ of batchLint(
      taskGraph,
      { 'pkg-a:lint': { maxBatchSize: 1 }, 'pkg-b:lint': { maxBatchSize: 1 } },
      {},
      context,
    )) {
      // drain
    }
    expect(mockedSpawn).toHaveBeenCalledTimes(2);
  });

  it('rejects batching and forwards extra named ESLint CLI flags in standalone mode', () => {
    const projRoot = 'packages/react-components/pkg-a/library';
    const opts = { cache: true, inlineConfig: false, rule: 'no-console: error' };
    expect(canBatchTask(root, projRoot, opts)).toBe(false);
    expect(buildStandaloneEslintArgs(opts)).toEqual([
      '--cache',
      '--no-inline-config',
      '--rule',
      'no-console: error',
      'src',
    ]);
  });

  it('filters already-parsed Nx CLI flags from __unparsed__ and treats _ as positional targets', () => {
    const projRoot = 'packages/react-components/pkg-a/library';

    // Known executor and ESLint flags echoed into __unparsed__ by Nx still allow batching and are never duplicated.
    const batchableOpts = {
      maxWarnings: 0,
      maxBatchSize: 3,
      batchConcurrency: 2,
      __unparsed__: ['--max-warnings=0', '--maxBatchSize=3', '--batch-concurrency', '2'],
    };
    expect(canBatchTask(root, projRoot, batchableOpts)).toBe(true);
    expect(buildStandaloneEslintArgs(batchableOpts)).toEqual(['--max-warnings', '0', 'src']);

    // --quiet routes standalone without duplicating echoed flags from __unparsed__.
    const quietOpts = {
      quiet: true,
      maxWarnings: 0,
      __unparsed__: ['--quiet', '--max-warnings=0'],
    };
    expect(canBatchTask(root, projRoot, quietOpts)).toBe(false);
    expect(buildStandaloneEslintArgs(quietOpts)).toEqual(['--quiet', '--max-warnings', '0', 'src']);

    // Unparsed-only ESLint flags (not echoed as parsed option keys) disable batching and are preserved.
    const unparsedOnlyMaxWarnings = { __unparsed__: ['--max-warnings', '0'] };
    expect(canBatchTask(root, projRoot, unparsedOnlyMaxWarnings)).toBe(false);
    expect(buildStandaloneEslintArgs(unparsedOnlyMaxWarnings)).toEqual(['--max-warnings', '0', 'src']);

    const unparsedOnlyFix = { __unparsed__: ['--fix'] };
    expect(canBatchTask(root, projRoot, unparsedOnlyFix)).toBe(false);
    expect(buildStandaloneEslintArgs(unparsedOnlyFix)).toEqual(['--fix', 'src']);

    // Extra named flags echoed into __unparsed__ are forwarded once.
    const extraOpts = {
      rule: 'no-console:error',
      __unparsed__: ['--rule', 'no-console:error'],
    };
    expect(canBatchTask(root, projRoot, extraOpts)).toBe(false);
    expect(buildStandaloneEslintArgs(extraOpts)).toEqual(['--rule', 'no-console:error', 'src']);

    // Positional targets in `_` disable batching and replace default lint targets instead of emitting `--_`.
    const positionalOpts = {
      _: ['src/Button.tsx'],
      __unparsed__: ['src/Button.tsx'],
    };
    expect(canBatchTask(root, projRoot, positionalOpts)).toBe(false);
    expect(buildStandaloneEslintArgs(positionalOpts)).toEqual(['src/Button.tsx']);

    // Relative outputFile stays project-relative (matching cwd: projectRoot and `{projectRoot}/{options.outputFile}`); absolute paths stay intact.
    expect(buildStandaloneEslintArgs({ outputFile: 'reports/lint.json' })).toEqual([
      '--output-file',
      'reports/lint.json',
      'src',
    ]);
    const absReport = join(root, 'abs', 'lint.json');
    expect(buildStandaloneEslintArgs({ outputFile: absReport })).toEqual(['--output-file', absReport, 'src']);
  });

  it('counts fatal parsing errors once (matching ESLint errorCount) and preserves split UTF-8 stdout chunks', async () => {
    const task: BatchTaskDescriptor = {
      taskId: 'pkg-a:lint',
      projectName: 'pkg-a',
      projectRoot: 'packages/react-components/pkg-a/library',
      options: {},
      fileCount: 1,
    };
    const evaluated = evaluateTaskEslintResults(root, task, [
      {
        filePath: join(root, 'packages/react-components/pkg-a/library/src/index.ts'),
        messages: [{ ruleId: null, severity: 2, fatal: true, message: 'Parsing error', line: 1, column: 1 }],
        errorCount: 1,
        fatalErrorCount: 1,
        warningCount: 0,
      },
    ]);
    expect(evaluated.success).toBe(false);
    expect(evaluated.terminalOutput).toContain('✖ 1 problem (1 error, 0 warnings)');

    // Write a 3-byte UTF-8 character ("€" = 0xE2 0x82 0xAC) split across two separate pipe writes.
    const actualShared = jest.requireActual('./shared') as typeof import('./shared');
    const stubScript = join(root, 'node_modules', 'eslint', 'bin', 'utf8-split.js');
    mkdirSync(join(root, 'node_modules', 'eslint', 'bin'), { recursive: true });
    writeFileSync(
      stubScript,
      [
        'const buf = Buffer.from("café-€-path", "utf8");',
        'const splitAt = buf.indexOf(0xe2) + 1;',
        'process.stdout.write(buf.subarray(0, splitAt), () => {',
        '  setTimeout(() => process.stdout.write(buf.subarray(splitAt)), 10);',
        '});',
      ].join('\n'),
    );
    const res = await actualShared.spawnEslintProcess(stubScript, [], root, 'capture');
    expect(res.exitCode).toBe(0);
    expect(res.stdout).toBe('café-€-path');
  });

  it('delivers diagnostics to all tasks sharing the same project root and target paths', () => {
    const lintTask: BatchTaskDescriptor = {
      taskId: 'pkg-a:lint',
      projectName: 'pkg-a',
      projectRoot: 'packages/react-components/pkg-a/library',
      options: { maxWarnings: -1 },
      fileCount: 1,
    };
    const strictTask: BatchTaskDescriptor = {
      taskId: 'pkg-a:lint-strict',
      projectName: 'pkg-a',
      projectRoot: 'packages/react-components/pkg-a/library',
      options: { maxWarnings: 0 },
      fileCount: 1,
    };
    const warningFile = {
      filePath: join(root, 'packages/react-components/pkg-a/library/src/index.ts'),
      messages: [{ ruleId: 'no-console', severity: 1 as const, message: 'Unexpected console', line: 1, column: 1 }],
      errorCount: 0,
      fatalErrorCount: 0,
      warningCount: 1,
    };

    const bucketed = bucketEslintResultsByTask(root, [lintTask, strictTask], [warningFile]);
    expect(bucketed.get('pkg-a:lint')).toEqual([warningFile]);
    expect(bucketed.get('pkg-a:lint-strict')).toEqual([warningFile]);
    expect(evaluateTaskEslintResults(root, lintTask, bucketed.get('pkg-a:lint')!).success).toBe(true);
    expect(evaluateTaskEslintResults(root, strictTask, bucketed.get('pkg-a:lint-strict')!).success).toBe(false);
  });

  it('attributes nested child diagnostics to both the child and enclosing parent lint tasks', () => {
    const parentTask: BatchTaskDescriptor = {
      taskId: 'parent:lint',
      projectName: 'parent',
      projectRoot: 'packages/react-components/parent',
      options: {},
      fileCount: 1,
    };
    const childTask: BatchTaskDescriptor = {
      taskId: 'child:lint',
      projectName: 'child',
      projectRoot: 'packages/react-components/parent/src/child',
      options: {},
      fileCount: 1,
    };
    const childErrorFile = {
      filePath: join(root, 'packages/react-components/parent/src/child/src/index.ts'),
      messages: [{ ruleId: 'no-undef', severity: 2 as const, message: 'boom', line: 1, column: 1 }],
      errorCount: 1,
      fatalErrorCount: 0,
      warningCount: 0,
    };

    const bucketed = bucketEslintResultsByTask(root, [parentTask, childTask], [childErrorFile]);
    expect(bucketed.get('child:lint')).toEqual([childErrorFile]);
    expect(bucketed.get('parent:lint')).toEqual([childErrorFile]);
    expect(evaluateTaskEslintResults(root, childTask, bucketed.get('child:lint')!).success).toBe(false);
    expect(evaluateTaskEslintResults(root, parentTask, bucketed.get('parent:lint')!).success).toBe(false);
  });

  it('attributes lint failures under a symlinked workspace root using canonical file paths', async () => {
    const symlinkRoot = `${root}-link`;
    symlinkSync(root, symlinkRoot, 'dir');
    try {
      const canonicalRoot = realpathSync(root);
      const failingCanonicalFile = join(canonicalRoot, 'packages/react-components/pkg-b/library/src/index.ts');
      mockedSpawn.mockResolvedValueOnce({
        exitCode: 1,
        stdout: JSON.stringify([
          {
            filePath: join(canonicalRoot, 'packages/react-components/pkg-a/library/src/index.ts'),
            messages: [],
            errorCount: 0,
            warningCount: 0,
          },
          {
            filePath: failingCanonicalFile,
            messages: [{ ruleId: 'no-undef', severity: 2, message: 'boom', line: 1, column: 1 }],
            errorCount: 1,
            warningCount: 0,
          },
        ]),
        stderr: '',
      });

      const taskGraph: TaskGraph = {
        roots: ['pkg-a:lint', 'pkg-b:lint'],
        dependencies: { 'pkg-a:lint': [], 'pkg-b:lint': [] },
        continuousDependencies: {},
        tasks: {
          'pkg-a:lint': {
            id: 'pkg-a:lint',
            target: { project: 'pkg-a', target: 'lint' },
            overrides: {},
            outputs: [],
            parallelism: true,
          },
          'pkg-b:lint': {
            id: 'pkg-b:lint',
            target: { project: 'pkg-b', target: 'lint' },
            overrides: {},
            outputs: [],
            parallelism: true,
          },
        },
      };
      const context: ExecutorContext = {
        root: symlinkRoot,
        cwd: symlinkRoot,
        isVerbose: false,
        nxJsonConfiguration: {},
        projectGraph: { nodes: {}, dependencies: {} },
        projectsConfigurations: {
          version: 2,
          projects: {
            'pkg-a': { root: 'packages/react-components/pkg-a/library' },
            'pkg-b': { root: 'packages/react-components/pkg-b/library' },
          },
        },
      };

      const results: Record<string, { success: boolean; terminalOutput: string }> = {};
      for await (const item of batchLint(
        taskGraph,
        { 'pkg-a:lint': {}, 'pkg-b:lint': {} },
        { maxBatchSize: 5, batchConcurrency: 1 },
        context,
      )) {
        results[item.task] = {
          success: item.result.success,
          terminalOutput: item.result.terminalOutput,
        };
      }

      expect(mockedSpawn).toHaveBeenCalledTimes(1);
      expect(results['pkg-a:lint'].success).toBe(true);
      expect(results['pkg-b:lint'].success).toBe(false);
      expect(results['pkg-b:lint'].terminalOutput).toContain('src/index.ts');
      expect(results['pkg-b:lint'].terminalOutput).toContain('boom');
    } finally {
      rmSync(symlinkRoot, { force: true });
    }
  });

  it('re-runs the chunk standalone when a result is unassigned or exit code 1 yields no failing task', async () => {
    const taskGraph: TaskGraph = {
      roots: ['pkg-a:lint', 'pkg-b:lint'],
      dependencies: { 'pkg-a:lint': [], 'pkg-b:lint': [] },
      continuousDependencies: {},
      tasks: {
        'pkg-a:lint': {
          id: 'pkg-a:lint',
          target: { project: 'pkg-a', target: 'lint' },
          overrides: {},
          outputs: [],
          parallelism: true,
        },
        'pkg-b:lint': {
          id: 'pkg-b:lint',
          target: { project: 'pkg-b', target: 'lint' },
          overrides: {},
          outputs: [],
          parallelism: true,
        },
      },
    };
    const context: ExecutorContext = {
      root,
      cwd: root,
      isVerbose: false,
      nxJsonConfiguration: {},
      projectGraph: { nodes: {}, dependencies: {} },
      projectsConfigurations: {
        version: 2,
        projects: {
          'pkg-a': { root: 'packages/react-components/pkg-a/library' },
          'pkg-b': { root: 'packages/react-components/pkg-b/library' },
        },
      },
    };

    // Case 1: unassigned file result triggers standalone re-run of the chunk.
    mockedSpawn
      .mockResolvedValueOnce({
        exitCode: 1,
        stdout: JSON.stringify([
          {
            filePath: '/unrelated/outside/src/index.ts',
            messages: [{ ruleId: 'no-undef', severity: 2, message: 'unmatched error', line: 1, column: 1 }],
            errorCount: 1,
            warningCount: 0,
          },
        ]),
        stderr: '',
      })
      .mockResolvedValueOnce({ exitCode: 0, stdout: '', stderr: '' })
      .mockResolvedValueOnce({ exitCode: 1, stdout: 'standalone pkg-b failure', stderr: '' });

    const case1: Record<string, boolean> = {};
    for await (const item of batchLint(
      taskGraph,
      { 'pkg-a:lint': {}, 'pkg-b:lint': {} },
      { maxBatchSize: 5, batchConcurrency: 1 },
      context,
    )) {
      case1[item.task] = item.result.success;
    }
    expect(mockedSpawn).toHaveBeenCalledTimes(3);
    expect(case1['pkg-a:lint']).toBe(true);
    expect(case1['pkg-b:lint']).toBe(false);

    // Case 2: exitCode === 1 with empty/clean bucketed results still triggers standalone fallback.
    mockedSpawn.mockReset();
    mockedSpawn
      .mockResolvedValueOnce({ exitCode: 1, stdout: '[]', stderr: '' })
      .mockResolvedValueOnce({ exitCode: 0, stdout: '', stderr: '' })
      .mockResolvedValueOnce({ exitCode: 1, stdout: 'standalone failure', stderr: '' });

    const case2: Record<string, boolean> = {};
    for await (const item of batchLint(
      taskGraph,
      { 'pkg-a:lint': {}, 'pkg-b:lint': {} },
      { maxBatchSize: 5, batchConcurrency: 1 },
      context,
    )) {
      case2[item.task] = item.result.success;
    }
    expect(mockedSpawn).toHaveBeenCalledTimes(3);
    expect(case2['pkg-a:lint']).toBe(true);
    expect(case2['pkg-b:lint']).toBe(false);
  });
});
