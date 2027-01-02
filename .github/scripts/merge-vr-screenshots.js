// @ts-check

const {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} = require('node:fs');
const { basename, dirname, isAbsolute, join, posix, relative, resolve } = require('node:path');

/**
 * Deterministic code-unit string comparator (locale-independent).
 *
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
function compareCodeUnit(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * @param {string[]} files
 * @returns {boolean}
 */
function hasPngFiles(files) {
  return files.some(file => /\.png$/i.test(file));
}

/**
 * Recursively collect globally sorted POSIX-relative file paths under `dirPath`.
 *
 * @param {string} dirPath
 * @param {string} [prefix]
 * @returns {string[]}
 */
function listRelativeFiles(dirPath, prefix = '') {
  /** @type {string[]} */
  const files = [];
  const entries = readdirSync(dirPath, { withFileTypes: true }).sort((a, b) => compareCodeUnit(a.name, b.name));

  for (const entry of entries) {
    const relPath = prefix ? posix.join(prefix, entry.name) : entry.name;
    const fullPath = join(dirPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...listRelativeFiles(fullPath, relPath));
    } else if (entry.isFile()) {
      files.push(relPath);
    }
  }

  return prefix ? files : files.sort(compareCodeUnit);
}

/**
 * @param {string} baseDir
 * @param {string} targetPath
 * @returns {boolean}
 */
function isStrictlyInside(baseDir, targetPath) {
  const rel = relative(resolve(baseDir), resolve(targetPath));
  return (
    rel.length > 0 && !isAbsolute(rel) && rel !== '..' && !rel.startsWith(`..${posix.sep}`) && !rel.startsWith('..\\')
  );
}

/**
 * Validate that a project name is a single, non-traversal path segment.
 *
 * @param {unknown} project
 * @param {string} context
 * @returns {string}
 */
function assertSafeProjectName(project, context) {
  if (
    typeof project !== 'string' ||
    project.length === 0 ||
    project === '.' ||
    project === '..' ||
    /[/\\\0]/.test(project)
  ) {
    throw new Error(`Unsafe project name ${JSON.stringify(project)} in ${context}`);
  }
  return project;
}

/**
 * Sparse PR artifacts retain their partition numbers in the six-way VRT layout.
 * The baseline uses expectedShards instead, and must never accept gaps.
 *
 * @param {Record<string, string[]>} partitions
 */
function validatePlannedPartitions(partitions) {
  if (!partitions || typeof partitions !== 'object' || Array.isArray(partitions)) {
    throw new Error('Expected a JSON object for --planned-partitions');
  }
  for (const [id, projects] of Object.entries(partitions)) {
    if (
      !/^[0-5]$/.test(id) ||
      !Array.isArray(projects) ||
      !projects.length ||
      new Set(projects).size !== projects.length
    ) {
      throw new Error(`Invalid planned partition or project set: ${id}`);
    }
    for (const project of projects) {
      if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(assertSafeProjectName(project, `planned partition ${id}`))) {
        throw new Error(`Invalid planned project: ${project}`);
      }
    }
  }
}

/**
 * @param {string[]} actual
 * @param {string[]} expected
 */
function sameNames(actual, expected) {
  return actual.length === expected.length && expected.every(name => actual.includes(name));
}

/**
 * Validate that a manifest relative file path uses safe POSIX path segments without traversal.
 *
 * @param {unknown} relFile
 * @param {string} context
 * @returns {string}
 */
function assertSafeRelativeFilePath(relFile, context) {
  if (typeof relFile !== 'string' || relFile.length === 0 || relFile.startsWith('/') || /[\\\0]/.test(relFile)) {
    throw new Error(`Unsafe relative file path ${JSON.stringify(relFile)} in ${context}`);
  }
  const segments = relFile.split('/');
  if (segments.some(seg => seg.length === 0 || seg === '.' || seg === '..')) {
    throw new Error(`Unsafe relative file path ${JSON.stringify(relFile)} in ${context}`);
  }
  return relFile;
}

/**
 * Resolve symlinks for `targetPath` (or its nearest existing ancestor if it does not yet exist)
 * so containment and overlap checks catch symlink aliases before any read or destructive operation.
 *
 * @param {string} targetPath
 * @returns {string}
 */
function canonicalizePath(targetPath) {
  let current = resolve(targetPath);
  /** @type {string[]} */
  const suffix = [];
  while (!existsSync(current)) {
    const parent = dirname(current);
    if (parent === current) {
      break;
    }
    suffix.unshift(basename(current));
    current = parent;
  }
  const canonicalBase = existsSync(current) ? realpathSync(current) : current;
  return suffix.length > 0 ? join(canonicalBase, ...suffix) : canonicalBase;
}

/**
 * Resolve a path under `baseDir` and assert strict containment both lexically and after
 * resolving symlinks.
 *
 * @param {string} baseDir
 * @param {string[]} segments
 * @param {string} context
 * @returns {string}
 */
function resolveContainedPath(baseDir, segments, context) {
  const resolvedBase = resolve(baseDir);
  const resolvedTarget = resolve(resolvedBase, ...segments);
  if (!isStrictlyInside(resolvedBase, resolvedTarget)) {
    throw new Error(`Resolved path "${resolvedTarget}" escapes base directory "${resolvedBase}" (${context})`);
  }
  const canonicalBase = canonicalizePath(resolvedBase);
  const canonicalTarget = canonicalizePath(resolvedTarget);
  if (!isStrictlyInside(canonicalBase, canonicalTarget)) {
    throw new Error(`Canonical path "${canonicalTarget}" escapes base directory "${canonicalBase}" (${context})`);
  }
  return resolvedTarget;
}

/**
 * @typedef {{
 *   partitionIndex: number;
 *   totalPartitions: number;
 *   expectedProjects: string[];
 *   projects: Record<string, { files: string[]; count: number }>;
 * }} ShardManifest
 */

/**
 * Load and validate project files (and manifest metadata) for a single shard directory.
 *
 * @param {string} shardName
 * @param {string} shardPath
 * @param {{
 *   requireManifest: boolean;
 *   expectedShards?: number;
 *   summaryPath?: string;
 *   plannedProjects?: string[];
 * }} options
 * @returns {{
 *   projects: Map<string, string[]>;
 *   manifest?: ShardManifest;
 * }}
 */
function readShard(shardName, shardPath, options) {
  /** @type {Map<string, string[]>} */
  const projects = new Map();
  const manifestPath = join(shardPath, 'shard-manifest.json');
  if (options.plannedProjects) {
    const entries = readdirSync(shardPath, { withFileTypes: true });
    const directories = entries.filter(entry => entry.isDirectory()).map(entry => entry.name);
    const metadata = ['shard-manifest.json', 'screenshots-report.json'];
    const unexpected = entries.some(
      entry => !entry.isDirectory() && !(entry.isFile() && metadata.includes(entry.name)),
    );
    if (!sameNames(directories, options.plannedProjects) || unexpected) {
      throw new Error(`Artifact contents do not match planned projects in shard "${shardName}"`);
    }
  }

  if (!existsSync(manifestPath)) {
    if (options.requireManifest) {
      throw new Error(`Missing required shard-manifest.json in shard "${shardName}" (${manifestPath})`);
    }

    // Fallback for non-manifest local merges
    const reportPath = join(shardPath, 'screenshots-report.json');
    /** @type {string[]} */
    let candidateProjects;
    if (existsSync(reportPath)) {
      const report = JSON.parse(readFileSync(reportPath, 'utf-8'));
      if (!report || typeof report !== 'object' || Array.isArray(report)) {
        throw new Error(`Invalid screenshots-report.json in shard "${shardName}" (${reportPath})`);
      }
      candidateProjects = Object.keys(report).sort((a, b) => a.localeCompare(b));
    } else {
      candidateProjects = readdirSync(shardPath, { withFileTypes: true })
        .filter(entry => entry.isDirectory())
        .map(entry => entry.name)
        .sort((a, b) => a.localeCompare(b));
    }

    for (const project of candidateProjects) {
      assertSafeProjectName(project, `shard "${shardName}"`);
      const projectDir = resolveContainedPath(shardPath, [project], `shard "${shardName}" project "${project}"`);
      if (!existsSync(projectDir)) {
        continue;
      }
      const files = listRelativeFiles(projectDir);
      if (files.length > 0) {
        projects.set(project, files);
      }
    }

    return { projects };
  }

  /** @type {any} */
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    throw new Error(`Invalid shard-manifest.json in shard "${shardName}" (${manifestPath})`);
  }

  if (!Number.isInteger(manifest.partitionIndex) || manifest.partitionIndex < 0) {
    throw new Error(
      `Invalid or missing partitionIndex in shard "${shardName}" (${manifestPath}): ${JSON.stringify(
        manifest.partitionIndex,
      )}`,
    );
  }

  if (!Number.isInteger(manifest.totalPartitions) || manifest.totalPartitions < 1) {
    throw new Error(
      `Invalid or missing totalPartitions in shard "${shardName}" (${manifestPath}): ${JSON.stringify(
        manifest.totalPartitions,
      )}`,
    );
  }

  if (manifest.partitionIndex >= manifest.totalPartitions) {
    throw new Error(
      `Out-of-range partitionIndex=${manifest.partitionIndex} for totalPartitions=${manifest.totalPartitions} in shard "${shardName}"`,
    );
  }

  if (options.expectedShards !== undefined && manifest.totalPartitions !== options.expectedShards) {
    throw new Error(
      `Shard "${shardName}" declares totalPartitions=${manifest.totalPartitions}, expected ${options.expectedShards}`,
    );
  }

  if (
    !Array.isArray(manifest.expectedProjects) ||
    manifest.expectedProjects.some((/** @type {unknown} */ p) => typeof p !== 'string' || p.length === 0)
  ) {
    throw new Error(
      `Invalid or missing expectedProjects array in shard "${shardName}" (${manifestPath}): ${JSON.stringify(
        manifest.expectedProjects,
      )}`,
    );
  }
  for (const expectedProject of manifest.expectedProjects) {
    assertSafeProjectName(expectedProject, `shard "${shardName}" expectedProjects`);
  }

  if (!manifest.projects || typeof manifest.projects !== 'object' || Array.isArray(manifest.projects)) {
    throw new Error(`Invalid or missing projects object in shard "${shardName}" (${manifestPath})`);
  }

  if (options.plannedProjects) {
    if (`vrscreenshot-shard-${manifest.partitionIndex}` !== shardName) {
      throw new Error(`Manifest partitionIndex=${manifest.partitionIndex} does not match artifact "${shardName}"`);
    }
    if (
      !sameNames(manifest.expectedProjects, options.plannedProjects) ||
      !sameNames(Object.keys(manifest.projects), options.plannedProjects)
    ) {
      throw new Error(`Manifest does not match planned projects in shard "${shardName}"`);
    }
  }

  for (const [project, meta] of Object.entries(manifest.projects)) {
    assertSafeProjectName(project, `shard "${shardName}" manifest.projects`);
    if (!meta || typeof meta !== 'object' || !Array.isArray(meta.files) || typeof meta.count !== 'number') {
      throw new Error(`Invalid manifest entry for project "${project}" in shard "${shardName}"`);
    }
    if (meta.count !== meta.files.length) {
      throw new Error(
        `Manifest count mismatch for project "${project}" in shard "${shardName}": count=${meta.count}, files.length=${meta.files.length}`,
      );
    }
    for (const relFile of meta.files) {
      assertSafeRelativeFilePath(relFile, `shard "${shardName}" project "${project}"`);
    }

    const projectDir = resolveContainedPath(shardPath, [project], `shard "${shardName}" project "${project}"`);
    const actualFiles = existsSync(projectDir) ? listRelativeFiles(projectDir) : [];
    const expectedFiles = [...meta.files].sort(compareCodeUnit);

    if (actualFiles.length !== expectedFiles.length || actualFiles.some((file, idx) => file !== expectedFiles[idx])) {
      throw new Error(
        `Files on disk do not match shard-manifest.json for project "${project}" in shard "${shardName}": expected ${expectedFiles.length} files, found ${actualFiles.length}`,
      );
    }

    if (hasPngFiles(actualFiles)) {
      if (
        options.plannedProjects &&
        actualFiles.some(file => /\.png$/i.test(file) && statSync(join(projectDir, file)).size === 0)
      ) {
        throw new Error(`Empty PNG for project "${project}" in shard "${shardName}"`);
      }
      projects.set(project, actualFiles);
    }
  }

  // Blocking D2 check: every project scheduled in expectedProjects must produce >= 1 PNG screenshot.
  // Empty output is allowed ONLY when expectedProjects is [] (intentionally skipped shard).
  /** @type {string[]} */
  const emptyExpectedProjects = [];
  for (const expectedProject of manifest.expectedProjects) {
    const meta = manifest.projects[expectedProject];
    const actualFiles = projects.get(expectedProject) ?? [];
    if (!meta || meta.count === 0 || !hasPngFiles(actualFiles)) {
      emptyExpectedProjects.push(expectedProject);
    }
  }

  if (emptyExpectedProjects.length > 0) {
    const errorMessage =
      `Shard "${shardName}" (partitionIndex=${manifest.partitionIndex}/${manifest.totalPartitions}) ` +
      `scheduled expectedProjects [${manifest.expectedProjects.join(', ')}] but produced 0 screenshots for: ` +
      `[${emptyExpectedProjects.join(', ')}]. Storywright may have caught an error and exited 0.`;

    if (options.summaryPath) {
      appendFileSync(summaryPathSafe(options.summaryPath), `### VR Screenshot Merge Failed\n\n${errorMessage}\n`);
    }

    throw new Error(errorMessage);
  }

  return { projects, manifest };
}

/**
 * @param {string} p
 * @returns {string}
 */
function summaryPathSafe(p) {
  return p;
}

/**
 * @param {string} baseDir
 * @param {string} targetDir
 * @returns {boolean}
 */
function isSameOrInside(baseDir, targetDir) {
  const rel = relative(baseDir, targetDir);
  return (
    rel === '' || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith(`..${posix.sep}`) && !rel.startsWith('..\\'))
  );
}

/**
 * Merge sharded VR screenshots into a single output directory with strict shard identity,
 * expected-project completeness, and filename collision checking.
 *
 * @param {{
 *   shardsDir: string;
 *   outputDir: string;
 *   expectedShards?: number;
 *   plannedPartitions?: Record<string, string[]>;
 *   requireManifest?: boolean;
 *   summaryPath?: string;
 * }} options
 */
function mergeVrScreenshots(options) {
  const shardsDir = resolve(options.shardsDir);
  const outputDir = resolve(options.outputDir);
  const canonicalShardsDir = canonicalizePath(shardsDir);
  const canonicalOutputDir = canonicalizePath(outputDir);
  const { expectedShards, plannedPartitions, summaryPath } = options;
  if (plannedPartitions !== undefined) {
    if (expectedShards !== undefined) {
      throw new Error('Cannot combine planned partitions and expected shards');
    }
    validatePlannedPartitions(plannedPartitions);
  }
  const requireManifest =
    plannedPartitions !== undefined ||
    (options.requireManifest ?? (expectedShards !== undefined || process.env.CI === 'true'));

  if (
    isSameOrInside(outputDir, shardsDir) ||
    isSameOrInside(shardsDir, outputDir) ||
    isSameOrInside(canonicalOutputDir, canonicalShardsDir) ||
    isSameOrInside(canonicalShardsDir, canonicalOutputDir)
  ) {
    throw new Error(`Output directory (${outputDir}) must not equal or overlap shards directory (${shardsDir})`);
  }

  const plannedNames = plannedPartitions && Object.keys(plannedPartitions).map(id => `vrscreenshot-shard-${id}`);
  if (!existsSync(shardsDir) && plannedNames?.length !== 0) {
    throw new Error(`Shards directory does not exist: ${shardsDir}`);
  }

  const entries = existsSync(shardsDir) ? readdirSync(shardsDir, { withFileTypes: true }) : [];
  const shardNames = entries
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort((a, b) => a.localeCompare(b));

  if (plannedNames && (entries.length !== shardNames.length || !sameNames(shardNames, plannedNames))) {
    const found = entries.map(entry => entry.name).join(', ');
    throw new Error(`Expected planned shards [${plannedNames.join(', ')}], found [${found}]`);
  }

  if (expectedShards !== undefined && shardNames.length !== expectedShards) {
    throw new Error(
      `Expected ${expectedShards} screenshot shard directories under ${shardsDir}, found ${
        shardNames.length
      }: [${shardNames.join(', ')}]`,
    );
  }

  /** @type {Map<string, Map<string, string[]>>} shardName -> (project -> files) */
  const shardData = new Map();
  /** @type {Set<string>} */
  const allProjects = new Set();
  /** @type {Map<number, string>} partitionIndex -> shardName */
  const seenPartitionIndices = new Map();
  /** @type {number | undefined} */
  let declaredTotalPartitions;

  for (const shardName of shardNames) {
    const shardPath = resolveContainedPath(shardsDir, [shardName], `shard "${shardName}"`);
    const { projects, manifest } = readShard(shardName, shardPath, {
      requireManifest,
      expectedShards: plannedPartitions ? 6 : expectedShards,
      plannedProjects: plannedPartitions?.[shardName.slice('vrscreenshot-shard-'.length)],
      summaryPath,
    });

    if (manifest) {
      if (seenPartitionIndices.has(manifest.partitionIndex)) {
        throw new Error(
          `Duplicate shard partitionIndex ${manifest.partitionIndex} found in shards "${seenPartitionIndices.get(
            manifest.partitionIndex,
          )}" and "${shardName}"`,
        );
      }
      seenPartitionIndices.set(manifest.partitionIndex, shardName);

      if (declaredTotalPartitions === undefined) {
        declaredTotalPartitions = manifest.totalPartitions;
      } else if (manifest.totalPartitions !== declaredTotalPartitions) {
        throw new Error(
          `Inconsistent totalPartitions across shards: shard "${shardName}" has ${manifest.totalPartitions}, expected ${declaredTotalPartitions}`,
        );
      }
    }

    shardData.set(shardName, projects);
    for (const project of projects.keys()) {
      allProjects.add(project);
    }
  }

  if (plannedPartitions === undefined && seenPartitionIndices.size > 0) {
    const expectedTotal = expectedShards ?? declaredTotalPartitions ?? seenPartitionIndices.size;
    /** @type {number[]} */
    const missingPartitionIndices = [];
    for (let idx = 0; idx < expectedTotal; idx++) {
      if (!seenPartitionIndices.has(idx)) {
        missingPartitionIndices.push(idx);
      }
    }
    if (missingPartitionIndices.length > 0 || seenPartitionIndices.size !== expectedTotal) {
      const foundIndices = Array.from(seenPartitionIndices.keys()).sort((a, b) => a - b);
      throw new Error(
        `Missing expected shard partitionIndex(es): [${missingPartitionIndices.join(', ')}] (expected 0..${
          expectedTotal - 1
        }, found [${foundIndices.join(', ')}])`,
      );
    }
  }

  const sortedProjects = Array.from(allProjects).sort((a, b) => a.localeCompare(b));

  /** @type {Map<string, Map<string, string>>} project -> (relFile -> firstShardName) */
  const seenByProject = new Map();
  /** @type {Array<{ project: string, file: string, firstShard: string, secondShard: string }>} */
  const collisions = [];
  /** @type {Record<string, Record<string, number>>} */
  const shardCountsByProject = {};

  for (const project of sortedProjects) {
    seenByProject.set(project, new Map());
    shardCountsByProject[project] = {};
    for (const shardName of shardNames) {
      shardCountsByProject[project][shardName] = 0;
    }
  }

  for (const shardName of shardNames) {
    const projects = shardData.get(shardName);
    if (!projects) {
      continue;
    }
    for (const [project, files] of projects.entries()) {
      const projectSeen = /** @type {Map<string, string>} */ (seenByProject.get(project));
      shardCountsByProject[project][shardName] = files.length;
      for (const relFile of files) {
        const existingShard = projectSeen.get(relFile);
        if (existingShard !== undefined) {
          collisions.push({
            project,
            file: relFile,
            firstShard: existingShard,
            secondShard: shardName,
          });
        } else {
          projectSeen.set(relFile, shardName);
        }
      }
    }
  }

  if (collisions.length > 0) {
    const sample = collisions
      .slice(0, 50)
      .map(c => `  - [${c.project}] ${c.file} (in "${c.firstShard}" and "${c.secondShard}")`)
      .join('\n');
    const remainder = collisions.length > 50 ? `\n  ... and ${collisions.length - 50} more` : '';
    const errorMessage = `Detected ${collisions.length} duplicate VR screenshot filename collision(s) across shards:\n${sample}${remainder}`;

    if (summaryPath) {
      appendFileSync(
        summaryPath,
        `### VR Screenshot Merge Failed\n\nDetected **${
          collisions.length
        }** duplicate filename collision(s) across shards:\n\n${collisions
          .slice(0, 20)
          .map(c => `- \`${c.project}/${c.file}\` (${c.firstShard}, ${c.secondShard})`)
          .join('\n')}\n`,
      );
    }

    throw new Error(errorMessage);
  }

  // Re-verify every source project directory does not canonically overlap outputDir before deleting outputDir.
  for (const shardName of shardNames) {
    const projects = shardData.get(shardName);
    if (!projects) {
      continue;
    }
    const shardPath = resolveContainedPath(shardsDir, [shardName], `shard "${shardName}"`);
    for (const project of projects.keys()) {
      const shardProjectDir = resolveContainedPath(shardPath, [project], `shard "${shardName}" project "${project}"`);
      const canonicalProjectDir = canonicalizePath(shardProjectDir);
      if (
        isSameOrInside(canonicalOutputDir, canonicalProjectDir) ||
        isSameOrInside(canonicalProjectDir, canonicalOutputDir)
      ) {
        throw new Error(
          `Output directory (${outputDir}) must not equal or overlap source project directory (${shardProjectDir})`,
        );
      }
    }
  }

  rmSync(outputDir, { recursive: true, force: true });
  mkdirSync(outputDir, { recursive: true });

  /** @type {Record<string, { path: string }>} */
  const report = {};
  /** @type {Record<string, number>} */
  const projectTotals = {};
  let totalFiles = 0;

  for (const project of sortedProjects) {
    assertSafeProjectName(project, 'merged project list');
    const projectOutputDir = resolveContainedPath(outputDir, [project], `output project "${project}"`);
    mkdirSync(projectOutputDir, { recursive: true });
    let projectTotal = 0;

    for (const shardName of shardNames) {
      const files = shardData.get(shardName)?.get(project) ?? [];
      if (files.length === 0) {
        continue;
      }
      const shardProjectDir = resolveContainedPath(
        join(shardsDir, shardName),
        [project],
        `shard "${shardName}" project "${project}"`,
      );
      for (const relFile of files) {
        assertSafeRelativeFilePath(relFile, `shard "${shardName}" project "${project}"`);
        const segments = relFile.split('/');
        const srcPath = resolveContainedPath(shardProjectDir, segments, `source file "${relFile}"`);
        const dstPath = resolveContainedPath(projectOutputDir, segments, `destination file "${relFile}"`);
        mkdirSync(dirname(dstPath), { recursive: true });
        copyFileSync(srcPath, dstPath);
        projectTotal++;
        totalFiles++;
      }
    }

    if (projectTotal > 0) {
      report[project] = { path: project };
      projectTotals[project] = projectTotal;
    }
  }

  const reportPath = join(outputDir, 'screenshots-report.json');
  writeFileSync(reportPath, JSON.stringify(report, null, 2));

  const summaryLines = [
    '### VR Screenshot Merge Summary',
    '',
    `- Shards merged: **${shardNames.length}** (${shardNames.join(', ') || 'none'})`,
    `- Duplicate filename collisions: **0**`,
    `- Total screenshots: **${totalFiles}**`,
    '',
  ];

  if (sortedProjects.length > 0) {
    const header = `| Project | ${shardNames.join(' | ')} | Total |`;
    const divider = `| --- | ${shardNames.map(() => '---:').join(' | ')} | ---: |`;
    summaryLines.push(header, divider);

    for (const project of sortedProjects) {
      const counts = shardNames.map(s => String(shardCountsByProject[project][s] ?? 0));
      summaryLines.push(`| \`${project}\` | ${counts.join(' | ')} | **${projectTotals[project] ?? 0}** |`);
    }
    summaryLines.push('');
  } else {
    summaryLines.push('_No affected VRT projects produced screenshots._', '');
  }

  const summaryMarkdown = summaryLines.join('\n');
  console.info(summaryMarkdown);

  if (summaryPath) {
    appendFileSync(summaryPath, summaryMarkdown);
  }

  return {
    report,
    totalFiles,
    projectTotals,
    shardCountsByProject,
    collisions,
  };
}

/**
 * Parse CLI flags.
 *
 * @param {string[]} argv
 */
function parseArgs(argv) {
  /** @type {Partial<Parameters<typeof mergeVrScreenshots>[0]>} */
  const parsed = {};

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--shards-dir' && argv[i + 1]) {
      parsed.shardsDir = argv[++i];
    } else if (arg === '--output-dir' && argv[i + 1]) {
      parsed.outputDir = argv[++i];
    } else if (arg === '--expected-shards' && argv[i + 1]) {
      const value = Number(argv[++i]);
      if (!Number.isInteger(value) || value < 1) {
        throw new Error(`Invalid --expected-shards value: ${argv[i]}`);
      }
      parsed.expectedShards = value;
    } else if ((arg === '--planned-partitions' && argv[i + 1]) || arg === '--allow-empty-plan') {
      if (parsed.plannedPartitions !== undefined) {
        throw new Error('Specify only one planned partition map');
      }
      const json = arg === '--allow-empty-plan' ? '{}' : argv[++i];
      const partitions = JSON.parse(json);
      validatePlannedPartitions(partitions);
      // JSON.parse silently keeps only the last value for repeated keys. The validated
      // grammar permits colons only between a partition key and its project list.
      if ((json.match(/:/g) ?? []).length !== Object.keys(partitions).length) {
        throw new Error('Duplicate planned partition ID');
      }
      parsed.plannedPartitions = partitions;
    } else if (arg === '--require-manifest') {
      parsed.requireManifest = true;
    } else {
      throw new Error(`Unknown or incomplete argument: ${arg}`);
    }
  }

  if (
    !parsed.shardsDir ||
    !parsed.outputDir ||
    (parsed.expectedShards !== undefined && parsed.plannedPartitions !== undefined)
  ) {
    throw new Error(
      'Usage: node merge-vr-screenshots.js --shards-dir <dir> --output-dir <dir> [--expected-shards <N> | --planned-partitions <json> | --allow-empty-plan] [--require-manifest]',
    );
  }

  return { ...parsed, shardsDir: parsed.shardsDir, outputDir: parsed.outputDir };
}

if (require.main === module) {
  try {
    const args = parseArgs(process.argv.slice(2));
    mergeVrScreenshots({
      ...args,
      summaryPath: process.env.GITHUB_STEP_SUMMARY,
    });
  } catch (err) {
    console.error(`❌ ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}

module.exports = {
  mergeVrScreenshots,
  parseArgs,
  listRelativeFiles,
};
