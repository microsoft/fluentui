import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

import { type LintExecutorSchema } from './schema';

export interface EslintLintMessage {
  ruleId: string | null;
  severity: 1 | 2;
  message: string;
  line?: number;
  column?: number;
  fatal?: boolean;
}

export interface EslintFileResult {
  filePath: string;
  messages: EslintLintMessage[];
  errorCount: number;
  fatalErrorCount?: number;
  warningCount: number;
  suppressedMessages?: unknown[];
}

export interface BatchTaskDescriptor {
  taskId: string;
  projectName: string;
  projectRoot: string;
  options: LintExecutorSchema;
  fileCount: number;
}

export interface EslintCommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.cjs', '.mjs']);
const DEFAULT_MAX_BATCH_SIZE = 5;
const MAX_SAFE_BATCH_CONCURRENCY = 3;
const EXECUTOR_ONLY_KEYS = new Set([
  'lintTargets',
  'lint-targets',
  'maxBatchSize',
  'max-batch-size',
  'batchConcurrency',
  'batch-concurrency',
]);
const KNOWN_EXECUTOR_KEYS = new Set([
  ...EXECUTOR_ONLY_KEYS,
  'fix',
  'quiet',
  'maxWarnings',
  'max-warnings',
  'outputFile',
  'output-file',
  'format',
  '_',
  '__unparsed__',
]);

const KNOWN_BOOLEAN_FLAGS = new Set(['fix', 'quiet']);

function toKebabCase(flag: string): string {
  return flag.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

export function getPositionalLintTargets(options: LintExecutorSchema): string[] {
  if (!Array.isArray(options._)) {
    return [];
  }
  return options._.map(item => String(item).trim()).filter(Boolean);
}

export function getUnparsedExtraArgs(options: LintExecutorSchema): string[] {
  if (!Array.isArray(options.__unparsed__) || options.__unparsed__.length === 0) {
    return [];
  }

  const handledFlags = new Set<string>();
  const booleanFlags = new Set<string>(KNOWN_BOOLEAN_FLAGS);

  for (const key of EXECUTOR_ONLY_KEYS) {
    handledFlags.add(toKebabCase(key));
  }
  for (const [key, value] of Object.entries(options)) {
    if (key === '_' || key === '__unparsed__' || value === undefined) {
      continue;
    }
    const normalized = toKebabCase(key.replace(/^-+/, ''));
    if (!normalized) {
      continue;
    }
    handledFlags.add(normalized);
    if (typeof value === 'boolean') {
      booleanFlags.add(normalized);
    }
  }

  const positionalSet = new Set(getPositionalLintTargets(options));
  const unparsed = options.__unparsed__;
  const result: string[] = [];

  for (let i = 0; i < unparsed.length; i++) {
    const token = unparsed[i];
    if (token === '--') {
      result.push(...unparsed.slice(i + 1));
      break;
    }

    if (token.startsWith('--') && token.length > 2) {
      const rawFlag = token.slice(2);
      const eqIdx = rawFlag.indexOf('=');
      const flagKey = eqIdx === -1 ? rawFlag : rawFlag.slice(0, eqIdx);
      const normalized = toKebabCase(flagKey);
      const strippedNo = normalized.startsWith('no-') ? normalized.slice(3) : null;
      const matchedKey = handledFlags.has(normalized)
        ? normalized
        : strippedNo && handledFlags.has(strippedNo)
        ? strippedNo
        : null;

      if (matchedKey) {
        if (eqIdx === -1 && i + 1 < unparsed.length) {
          const next = unparsed[i + 1];
          if (booleanFlags.has(matchedKey)) {
            if (next === 'true' || next === 'false') {
              i++;
            }
          } else if (!next.startsWith('-') || /^-\d/.test(next)) {
            i++;
          }
        }
        continue;
      }
      result.push(token);
      continue;
    }

    if (token.startsWith('-') && token.length >= 2) {
      const rawFlag = token.slice(1);
      const eqIdx = rawFlag.indexOf('=');
      const flagKey = eqIdx === -1 ? rawFlag : rawFlag.slice(0, eqIdx);
      if (handledFlags.has(flagKey)) {
        if (eqIdx === -1 && i + 1 < unparsed.length) {
          const next = unparsed[i + 1];
          if (booleanFlags.has(flagKey)) {
            if (next === 'true' || next === 'false') {
              i++;
            }
          } else if (!next.startsWith('-') || /^-\d/.test(next)) {
            i++;
          }
        }
        continue;
      }
      result.push(token);
      continue;
    }

    if (positionalSet.has(token)) {
      continue;
    }
    result.push(token);
  }

  return result;
}

export function getExtraEslintArgs(options: LintExecutorSchema): string[] {
  const args: string[] = [];
  for (const [key, value] of Object.entries(options)) {
    if (KNOWN_EXECUTOR_KEYS.has(key) || value === undefined) {
      continue;
    }
    const flagName = key.startsWith('-') ? key.replace(/^-+/, '') : toKebabCase(key);
    if (!flagName) {
      continue;
    }
    const prefix = flagName.length === 1 ? '-' : '--';
    if (typeof value === 'boolean') {
      args.push(value ? `${prefix}${flagName}` : `--no-${flagName}`);
    } else if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== undefined) {
          args.push(`${prefix}${flagName}`, String(item));
        }
      }
    } else {
      args.push(`${prefix}${flagName}`, String(value));
    }
  }
  return args;
}

export function hasExtraEslintOptions(options: LintExecutorSchema): boolean {
  return getExtraEslintArgs(options).length > 0;
}

export function resolveEslintBin(workspaceRoot: string): string {
  // Invoke eslint's JS entry point directly via `process.execPath` so Windows Node 22+
  // never attempts to spawn a `.cmd` shim without a shell (which throws EINVAL).
  return join(workspaceRoot, 'node_modules', 'eslint', 'bin', 'eslint.js');
}

export function getEslintMajorVersion(workspaceRoot: string): number | null {
  try {
    const pkgJsonPath = join(workspaceRoot, 'node_modules', 'eslint', 'package.json');
    const pkg = JSON.parse(readFileSync(pkgJsonPath, 'utf8')) as { version?: string };
    const major = Number.parseInt(String(pkg.version ?? '').split('.')[0], 10);
    return Number.isFinite(major) ? major : null;
  } catch {
    return null;
  }
}

export function shouldPassV10ConfigLookupFlag(eslintMajorVersion: number | null): boolean {
  // ESLint 9.x requires --flag v10_config_lookup_from_file so nested eslint.config.* files
  // are resolved from each linted file rather than process.cwd(). ESLint 10+ makes it default.
  return eslintMajorVersion === null || eslintMajorVersion === 9;
}

export function getLintTargets(options: LintExecutorSchema): string[] {
  if (Array.isArray(options.lintTargets) && options.lintTargets.length > 0) {
    return options.lintTargets;
  }
  return ['src'];
}

export function getMaxWarnings(options: LintExecutorSchema): number | undefined {
  const raw = options.maxWarnings ?? options['max-warnings'];
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : undefined;
}

export function getOutputFile(options: LintExecutorSchema): string | undefined {
  const raw = options.outputFile ?? options['output-file'];
  return typeof raw === 'string' && raw.length > 0 ? raw : undefined;
}

export function hasCwdSensitivePackageDir(workspaceRoot: string, projectRoot: string): boolean {
  for (const name of ['eslint.config.js', 'eslint.config.cjs', 'eslint.config.mjs']) {
    const configPath = join(workspaceRoot, projectRoot, name);
    if (existsSync(configPath)) {
      try {
        return readFileSync(configPath, 'utf8').includes('packageDir');
      } catch {
        return true;
      }
    }
  }
  return false;
}

export function canBatchTask(workspaceRoot: string, projectRoot: string, options: LintExecutorSchema): boolean {
  if (options.fix) {
    return false;
  }
  // ESLint's --quiet modifies rule execution (skipping warning-level rules) and changes how
  // --max-warnings behaves, so quiet tasks run standalone to preserve exact CLI semantics.
  if (options.quiet) {
    return false;
  }
  if (getOutputFile(options)) {
    return false;
  }
  if (typeof options.format === 'string' && options.format.length > 0) {
    return false;
  }
  if (getPositionalLintTargets(options).length > 0) {
    return false;
  }
  if (getUnparsedExtraArgs(options).length > 0) {
    return false;
  }
  if (hasExtraEslintOptions(options)) {
    return false;
  }
  if (hasCwdSensitivePackageDir(workspaceRoot, projectRoot)) {
    return false;
  }
  const targets = getLintTargets(options);
  return targets.every(target => existsSync(join(workspaceRoot, projectRoot, target)));
}

export function buildStandaloneEslintArgs(options: LintExecutorSchema): string[] {
  const args: string[] = [];

  if (options.fix) {
    args.push('--fix');
  }
  if (options.quiet) {
    args.push('--quiet');
  }
  const maxWarnings = getMaxWarnings(options);
  if (maxWarnings !== undefined) {
    args.push('--max-warnings', String(maxWarnings));
  }
  const outputFile = getOutputFile(options);
  if (outputFile) {
    // Pass outputFile through verbatim so project-relative paths stay under `cwd: projectRoot`
    // (matched by `{projectRoot}/{options.outputFile}`) and absolute paths stay intact
    // (matched by `{options.outputFile}`).
    args.push('--output-file', outputFile);
  }
  if (typeof options.format === 'string' && options.format.length > 0) {
    args.push('--format', options.format);
  }
  args.push(...getExtraEslintArgs(options));
  args.push(...getUnparsedExtraArgs(options));

  const positionalTargets = getPositionalLintTargets(options);
  args.push(...(positionalTargets.length > 0 ? positionalTargets : getLintTargets(options)));
  return args;
}

export function countLintableFiles(dirPath: string): number {
  if (!existsSync(dirPath)) {
    return 0;
  }

  let count = 0;
  const stack = [dirPath];

  while (stack.length > 0) {
    const current = stack.pop()!;
    let entries;
    try {
      entries = readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'lib') {
          continue;
        }
        stack.push(join(current, entry.name));
      } else if (entry.isFile()) {
        const dotIdx = entry.name.lastIndexOf('.');
        if (dotIdx !== -1 && SOURCE_EXTENSIONS.has(entry.name.slice(dotIdx))) {
          count++;
        }
      }
    }
  }

  return count;
}

export function resolveMaxBatchSize(override?: number): number {
  const envVal = process.env.FLUENT_ESLINT_BATCH_SIZE ? Number.parseInt(process.env.FLUENT_ESLINT_BATCH_SIZE, 10) : NaN;
  const candidate = Number.isFinite(envVal) && envVal > 0 ? envVal : override ?? DEFAULT_MAX_BATCH_SIZE;
  return Math.max(1, Math.floor(candidate));
}

export function resolveBatchConcurrency(override?: number): number {
  const envConcurrency = process.env.FLUENT_ESLINT_BATCH_CONCURRENCY
    ? Number.parseInt(process.env.FLUENT_ESLINT_BATCH_CONCURRENCY, 10)
    : NaN;
  // Cap simultaneous batched ESLint processes across all configuration paths to avoid
  // memory pressure on 16 GiB CI runners.
  if (Number.isFinite(envConcurrency) && envConcurrency > 0) {
    return Math.min(Math.max(1, Math.floor(envConcurrency)), MAX_SAFE_BATCH_CONCURRENCY);
  }
  if (typeof override === 'number' && Number.isFinite(override) && override > 0) {
    return Math.min(Math.max(1, Math.floor(override)), MAX_SAFE_BATCH_CONCURRENCY);
  }
  const nxParallel = process.env.NX_PARALLEL ? Number.parseInt(process.env.NX_PARALLEL, 10) : 3;
  const boundedParallel = Number.isFinite(nxParallel) && nxParallel > 0 ? nxParallel : 3;
  return Math.min(boundedParallel, MAX_SAFE_BATCH_CONCURRENCY);
}

/**
 * Partition tasks into file-count-balanced chunks, each bounded to at most `maxBatchSize` projects.
 * Uses Longest Processing Time (LPT) greedy assignment across the minimum needed buckets so heavy
 * packages spread across concurrent workers without exceeding memory bounds.
 */
export function partitionBatchTasks(
  tasks: BatchTaskDescriptor[],
  maxBatchSize: number,
  concurrency: number,
): BatchTaskDescriptor[][] {
  if (tasks.length === 0) {
    return [];
  }

  const safeMaxBatchSize = Math.max(1, maxBatchSize);
  const minBucketsForCap = Math.ceil(tasks.length / safeMaxBatchSize);
  const maxAmortizedBuckets = Math.max(1, Math.floor(tasks.length / 2));
  const bucketCount = Math.min(
    tasks.length,
    Math.max(minBucketsForCap, Math.min(Math.max(1, concurrency), maxAmortizedBuckets)),
  );

  const sorted = [...tasks].sort((a, b) => {
    if (b.fileCount !== a.fileCount) {
      return b.fileCount - a.fileCount;
    }
    return a.projectName.localeCompare(b.projectName);
  });

  const buckets: Array<{ tasks: BatchTaskDescriptor[]; load: number }> = Array.from({ length: bucketCount }, () => ({
    tasks: [],
    load: 0,
  }));

  for (const task of sorted) {
    let bestBucket = -1;
    let bestLoad = Number.POSITIVE_INFINITY;

    for (let i = 0; i < buckets.length; i++) {
      if (buckets[i].tasks.length >= safeMaxBatchSize) {
        continue;
      }
      if (buckets[i].load < bestLoad) {
        bestLoad = buckets[i].load;
        bestBucket = i;
      }
    }

    if (bestBucket === -1) {
      buckets.push({ tasks: [task], load: task.fileCount });
    } else {
      buckets[bestBucket].tasks.push(task);
      buckets[bestBucket].load += task.fileCount;
    }
  }

  return buckets.map(b => b.tasks).filter(chunk => chunk.length > 0);
}

function tryRealpath(targetPath: string): string {
  try {
    return realpathSync(targetPath);
  } catch {
    return resolve(targetPath);
  }
}

export function partitionEslintResultsByTask(
  workspaceRoot: string,
  tasks: BatchTaskDescriptor[],
  eslintResults: EslintFileResult[],
): { byTask: Map<string, EslintFileResult[]>; unassigned: EslintFileResult[] } {
  const byTask = new Map<string, EslintFileResult[]>();
  const unassigned: EslintFileResult[] = [];
  const taskMatchers = tasks.map(task => {
    byTask.set(task.taskId, []);
    const absProjectRoot = resolve(workspaceRoot, task.projectRoot);
    const prefixSet = new Set<string>();
    for (const target of getLintTargets(task.options)) {
      const lexicalPrefix = resolve(absProjectRoot, target);
      prefixSet.add(lexicalPrefix);
      prefixSet.add(tryRealpath(lexicalPrefix));
    }
    return { taskId: task.taskId, absProjectRoot, prefixes: Array.from(prefixSet) };
  });

  // Match deepest project root first in case one project root ever nests inside another,
  // while delivering results to all matching tasks that share that deepest project root
  // (for example, `proj:lint` and `proj:lint-strict` targeting the same paths).
  taskMatchers.sort((a, b) => b.absProjectRoot.length - a.absProjectRoot.length);

  for (const result of eslintResults) {
    const absFile = resolve(result.filePath);
    const canonicalFile = tryRealpath(absFile);
    const candidateFiles = canonicalFile === absFile ? [absFile] : [absFile, canonicalFile];
    let matchedRootLength: number | null = null;
    for (const matcher of taskMatchers) {
      if (matchedRootLength !== null && matcher.absProjectRoot.length < matchedRootLength) {
        break;
      }
      const matched = matcher.prefixes.some(prefix =>
        candidateFiles.some(file => file === prefix || file.startsWith(prefix + sep)),
      );
      if (matched) {
        byTask.get(matcher.taskId)!.push(result);
        matchedRootLength = matcher.absProjectRoot.length;
      }
    }
    if (matchedRootLength === null) {
      unassigned.push(result);
    }
  }

  return { byTask, unassigned };
}

export function bucketEslintResultsByTask(
  workspaceRoot: string,
  tasks: BatchTaskDescriptor[],
  eslintResults: EslintFileResult[],
): Map<string, EslintFileResult[]> {
  return partitionEslintResultsByTask(workspaceRoot, tasks, eslintResults).byTask;
}

export function evaluateTaskEslintResults(
  workspaceRoot: string,
  task: BatchTaskDescriptor,
  fileResults: EslintFileResult[],
): { success: boolean; terminalOutput: string } {
  let errorCount = 0;
  let warningCount = 0;
  const projectAbsRoot = resolve(workspaceRoot, task.projectRoot);
  const canonicalProjectRoot = tryRealpath(projectAbsRoot);
  const lines: string[] = [];

  for (const fileResult of fileResults) {
    // ESLint's `errorCount` already includes `fatalErrorCount`; do not double-count fatal errors.
    const fileErrors = fileResult.errorCount ?? 0;
    const fileWarnings = fileResult.warningCount ?? 0;
    errorCount += fileErrors;
    warningCount += fileWarnings;

    const visibleMessages = task.options.quiet
      ? fileResult.messages.filter(m => m.severity === 2 || m.fatal)
      : fileResult.messages;

    if (visibleMessages.length === 0) {
      continue;
    }

    lines.push('');
    const resolvedFilePath = resolve(fileResult.filePath);
    const displayBase =
      resolvedFilePath.startsWith(projectAbsRoot + sep) || resolvedFilePath === projectAbsRoot
        ? projectAbsRoot
        : canonicalProjectRoot;
    lines.push(relative(displayBase, resolvedFilePath) || fileResult.filePath);

    for (const msg of visibleMessages) {
      const loc = `${msg.line ?? 0}:${msg.column ?? 0}`.padEnd(8);
      const level = msg.severity === 2 || msg.fatal ? 'error' : 'warning';
      const rule = msg.ruleId ? `  ${msg.ruleId}` : '';
      lines.push(`  ${loc}  ${level.padEnd(7)}  ${msg.message}${rule}`);
    }
  }

  const maxWarnings = getMaxWarnings(task.options);
  const exceededMaxWarnings = maxWarnings !== undefined && maxWarnings >= 0 && warningCount > maxWarnings;
  const reportedWarnings = task.options.quiet && !exceededMaxWarnings ? 0 : warningCount;
  const totalProblems = errorCount + reportedWarnings;

  if (totalProblems > 0) {
    lines.push('');
    lines.push(
      `✖ ${totalProblems} ${totalProblems === 1 ? 'problem' : 'problems'} (${errorCount} ${
        errorCount === 1 ? 'error' : 'errors'
      }, ${reportedWarnings} ${reportedWarnings === 1 ? 'warning' : 'warnings'})`,
    );
  }
  if (exceededMaxWarnings) {
    lines.push(`ESLint found too many warnings (maximum: ${maxWarnings}).`);
  }

  const success = errorCount === 0 && !exceededMaxWarnings;
  const terminalOutput = lines.length > 0 ? `${lines.join('\n')}\n` : '';
  return { success, terminalOutput };
}

export function spawnEslintProcess(
  eslintBin: string,
  args: string[],
  cwd: string,
  stdioMode: 'inherit' | 'capture',
): Promise<EslintCommandResult> {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(process.execPath, [eslintBin, ...args], {
      cwd,
      stdio: stdioMode === 'inherit' ? 'inherit' : ['ignore', 'pipe', 'pipe'],
      env: process.env,
    });

    let stdout = '';
    let stderr = '';

    if (stdioMode === 'capture') {
      child.stdout?.setEncoding('utf8');
      child.stderr?.setEncoding('utf8');
      child.stdout?.on('data', (chunk: string) => {
        stdout += chunk;
      });
      child.stderr?.on('data', (chunk: string) => {
        stderr += chunk;
      });
    }

    child.on('error', rejectPromise);
    child.on('close', code => {
      resolvePromise({
        exitCode: code ?? 1,
        stdout,
        stderr,
      });
    });
  });
}
