import { type ExecutorContext, type TaskGraph } from '@nx/devkit';
import { type BatchExecutorTaskResult } from 'nx/src/config/misc-interfaces';
import { join } from 'node:path';

import { type LintExecutorSchema } from './schema';
import {
  type BatchTaskDescriptor,
  type EslintFileResult,
  buildStandaloneEslintArgs,
  canBatchTask,
  countLintableFiles,
  evaluateTaskEslintResults,
  getEslintMajorVersion,
  getLintTargets,
  getMaxWarnings,
  partitionBatchTasks,
  partitionEslintResultsByTask,
  resolveBatchConcurrency,
  resolveEslintBin,
  resolveMaxBatchSize,
  shouldPassV10ConfigLookupFlag,
  spawnEslintProcess,
} from './shared';

async function runStandaloneTask(
  workspaceRoot: string,
  eslintBin: string,
  task: BatchTaskDescriptor,
): Promise<BatchExecutorTaskResult> {
  const startTime = Date.now();
  const projectCwd = join(workspaceRoot, task.projectRoot);
  const args = buildStandaloneEslintArgs(task.options);

  try {
    const res = await spawnEslintProcess(eslintBin, args, projectCwd, 'capture');
    const endTime = Date.now();
    const terminalOutput = [res.stdout, res.stderr].filter(Boolean).join('');
    return {
      task: task.taskId,
      result: {
        success: res.exitCode === 0,
        terminalOutput,
        startTime,
        endTime,
      },
    };
  } catch (err) {
    const endTime = Date.now();
    return {
      task: task.taskId,
      result: {
        success: false,
        terminalOutput: err instanceof Error ? err.stack ?? err.message : String(err),
        startTime,
        endTime,
      },
    };
  }
}

async function runBatchedChunk(
  workspaceRoot: string,
  eslintBin: string,
  passV10Flag: boolean,
  chunk: BatchTaskDescriptor[],
): Promise<BatchExecutorTaskResult[]> {
  if (chunk.length === 1) {
    return [await runStandaloneTask(workspaceRoot, eslintBin, chunk[0])];
  }

  const startTime = Date.now();
  const args: string[] = [];

  if (passV10Flag) {
    args.push('--flag', 'v10_config_lookup_from_file');
  }
  args.push('--format', 'json');

  // Only forward --quiet when every task requests it AND none enforce maxWarnings:
  // ESLint 9 strips warning entries under --quiet, which would make maxWarnings checks pass falsely.
  const anyMaxWarnings = chunk.some(t => {
    const maxWarnings = getMaxWarnings(t.options);
    return maxWarnings !== undefined && maxWarnings >= 0;
  });
  if (chunk.every(t => Boolean(t.options.quiet)) && !anyMaxWarnings) {
    args.push('--quiet');
  }

  const seenTargets = new Set<string>();
  for (const task of chunk) {
    for (const target of getLintTargets(task.options)) {
      const targetPath = join(task.projectRoot, target);
      if (!seenTargets.has(targetPath)) {
        seenTargets.add(targetPath);
        args.push(targetPath);
      }
    }
  }

  let res: Awaited<ReturnType<typeof spawnEslintProcess>> | null = null;
  try {
    res = await spawnEslintProcess(eslintBin, args, workspaceRoot, 'capture');
  } catch {
    res = null;
  }
  const endTime = Date.now();

  let parsed: EslintFileResult[] | null = null;
  if (res && (res.exitCode === 0 || res.exitCode === 1)) {
    try {
      const candidate: unknown = JSON.parse(res.stdout);
      if (Array.isArray(candidate)) {
        parsed = candidate as EslintFileResult[];
      }
    } catch {
      parsed = null;
    }
  }

  // Fail-safe crash isolation: if a shared ESLint invocation crashed (exitCode >= 2 or malformed JSON,
  // e.g. syntax error in one project's eslint.config.*), re-run each task in this chunk standalone so
  // healthy sibling projects are not poisoned.
  if (!parsed) {
    const isolatedResults: BatchExecutorTaskResult[] = [];
    for (const task of chunk) {
      isolatedResults.push(await runStandaloneTask(workspaceRoot, eslintBin, task));
    }
    return isolatedResults;
  }

  const { byTask: bucketed, unassigned } = partitionEslintResultsByTask(workspaceRoot, chunk, parsed);

  const evaluatedResults: BatchExecutorTaskResult[] = chunk.map(task => {
    const fileResults = bucketed.get(task.taskId) ?? [];
    const evaluated = evaluateTaskEslintResults(workspaceRoot, task, fileResults);
    return {
      task: task.taskId,
      result: {
        success: evaluated.success,
        terminalOutput: evaluated.terminalOutput,
        startTime,
        endTime,
      },
    };
  });

  // Fail-safe result-attribution guard: if any ESLint file result could not be assigned to a task
  // in this chunk, or ESLint exited 1 without any task failing, re-run the chunk standalone so lint
  // failures can never be silently dropped or cached as successful.
  if (unassigned.length > 0 || (res!.exitCode === 1 && evaluatedResults.every(item => item.result.success))) {
    const isolatedResults: BatchExecutorTaskResult[] = [];
    for (const task of chunk) {
      isolatedResults.push(await runStandaloneTask(workspaceRoot, eslintBin, task));
    }
    return isolatedResults;
  }

  return evaluatedResults;
}

export async function* batchLint(
  taskGraph: TaskGraph,
  inputs: Record<string, LintExecutorSchema>,
  overrides: LintExecutorSchema,
  context: ExecutorContext,
): AsyncIterableIterator<BatchExecutorTaskResult> {
  const workspaceRoot = context.root;
  const eslintBin = resolveEslintBin(workspaceRoot);
  const eslintMajor = getEslintMajorVersion(workspaceRoot);
  const passV10Flag = shouldPassV10ConfigLookupFlag(eslintMajor);
  const projects = context.projectsConfigurations?.projects ?? {};

  const taskValues = Object.values(inputs ?? {});
  const configuredMaxBatchSize =
    overrides?.maxBatchSize ??
    taskValues.reduce<number | undefined>((min, opt) => {
      const val = opt?.maxBatchSize;
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        return min === undefined ? val : Math.min(min, val);
      }
      return min;
    }, undefined);
  const configuredConcurrency =
    overrides?.batchConcurrency ??
    taskValues.reduce<number | undefined>((min, opt) => {
      const val = opt?.batchConcurrency;
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        return min === undefined ? val : Math.min(min, val);
      }
      return min;
    }, undefined);

  const maxBatchSize = resolveMaxBatchSize(configuredMaxBatchSize);
  const concurrency = resolveBatchConcurrency(configuredConcurrency);

  const standaloneTasks: BatchTaskDescriptor[] = [];
  const batchableTasks: BatchTaskDescriptor[] = [];

  for (const task of Object.values(taskGraph.tasks)) {
    const projectName = task.target.project;
    const projectRoot = projects[projectName]?.root;
    if (!projectRoot) {
      yield {
        task: task.id,
        result: {
          success: false,
          terminalOutput: `Unable to resolve project root for "${projectName}".\n`,
          startTime: Date.now(),
          endTime: Date.now(),
        },
      };
      continue;
    }

    const taskOptions: LintExecutorSchema = inputs[task.id] ?? {};
    const targets = getLintTargets(taskOptions);
    const fileCount = targets.reduce((acc, t) => acc + countLintableFiles(join(workspaceRoot, projectRoot, t)), 0);
    const descriptor: BatchTaskDescriptor = {
      taskId: task.id,
      projectName,
      projectRoot,
      options: taskOptions,
      fileCount,
    };

    if (canBatchTask(workspaceRoot, projectRoot, taskOptions)) {
      batchableTasks.push(descriptor);
    } else {
      standaloneTasks.push(descriptor);
    }
  }

  const workQueue: Array<() => Promise<BatchExecutorTaskResult[]>> = [];

  for (const task of standaloneTasks) {
    workQueue.push(async () => [await runStandaloneTask(workspaceRoot, eslintBin, task)]);
  }

  if (batchableTasks.length === 1) {
    workQueue.push(async () => [await runStandaloneTask(workspaceRoot, eslintBin, batchableTasks[0])]);
  } else if (batchableTasks.length > 1) {
    const chunks = partitionBatchTasks(batchableTasks, maxBatchSize, concurrency);
    for (const chunk of chunks) {
      workQueue.push(() => runBatchedChunk(workspaceRoot, eslintBin, passV10Flag, chunk));
    }
  }

  // Stream completed chunk results back to Nx as each bounded worker finishes.
  const active = new Map<number, Promise<{ id: number; results: BatchExecutorTaskResult[] }>>();
  let nextWorkIdx = 0;
  let nextActiveId = 0;

  const scheduleMore = () => {
    while (active.size < concurrency && nextWorkIdx < workQueue.length) {
      const work = workQueue[nextWorkIdx++];
      const id = nextActiveId++;
      active.set(
        id,
        work().then(results => ({ id, results })),
      );
    }
  };

  scheduleMore();

  while (active.size > 0) {
    const completed = await Promise.race(active.values());
    active.delete(completed.id);
    scheduleMore();

    for (const item of completed.results) {
      yield item;
    }
  }
}

export default batchLint;
