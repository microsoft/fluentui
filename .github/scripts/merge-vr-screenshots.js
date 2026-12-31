// @ts-check

const {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} = require('node:fs');
const { dirname, join, posix, resolve } = require('node:path');

/**
 * Recursively collect sorted POSIX-relative file paths under `dirPath`.
 *
 * @param {string} dirPath
 * @param {string} [prefix]
 * @returns {string[]}
 */
function listRelativeFiles(dirPath, prefix = '') {
  /** @type {string[]} */
  const files = [];
  const entries = readdirSync(dirPath, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const relPath = prefix ? posix.join(prefix, entry.name) : entry.name;
    const fullPath = join(dirPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...listRelativeFiles(fullPath, relPath));
    } else if (entry.isFile()) {
      files.push(relPath);
    }
  }

  return files;
}

/**
 * Load and validate project files for a single shard directory.
 *
 * @param {string} shardName
 * @param {string} shardPath
 * @returns {Map<string, string[]>}
 */
function readShardProjects(shardName, shardPath) {
  /** @type {Map<string, string[]>} */
  const projects = new Map();
  const manifestPath = join(shardPath, 'shard-manifest.json');

  if (existsSync(manifestPath)) {
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
    if (!manifest || typeof manifest !== 'object' || !manifest.projects || typeof manifest.projects !== 'object') {
      throw new Error(`Invalid shard-manifest.json in shard "${shardName}" (${manifestPath})`);
    }

    for (const [project, meta] of Object.entries(manifest.projects)) {
      if (!meta || !Array.isArray(meta.files) || typeof meta.count !== 'number') {
        throw new Error(`Invalid manifest entry for project "${project}" in shard "${shardName}"`);
      }
      if (meta.count !== meta.files.length) {
        throw new Error(
          `Manifest count mismatch for project "${project}" in shard "${shardName}": count=${meta.count}, files.length=${meta.files.length}`,
        );
      }

      const projectDir = join(shardPath, project);
      const actualFiles = existsSync(projectDir) ? listRelativeFiles(projectDir) : [];
      const expectedFiles = [...meta.files].sort((a, b) => a.localeCompare(b));

      if (actualFiles.length !== expectedFiles.length || actualFiles.some((file, idx) => file !== expectedFiles[idx])) {
        throw new Error(
          `Files on disk do not match shard-manifest.json for project "${project}" in shard "${shardName}": expected ${expectedFiles.length} files, found ${actualFiles.length}`,
        );
      }

      if (actualFiles.length > 0) {
        projects.set(project, actualFiles);
      }
    }

    return projects;
  }

  // Fallback when merging shard directories that do not contain shard-manifest.json
  const reportPath = join(shardPath, 'screenshots-report.json');
  /** @type {string[]} */
  let candidateProjects;
  if (existsSync(reportPath)) {
    const report = JSON.parse(readFileSync(reportPath, 'utf-8'));
    candidateProjects = Object.keys(report).sort((a, b) => a.localeCompare(b));
  } else {
    candidateProjects = readdirSync(shardPath, { withFileTypes: true })
      .filter(entry => entry.isDirectory())
      .map(entry => entry.name)
      .sort((a, b) => a.localeCompare(b));
  }

  for (const project of candidateProjects) {
    const projectDir = join(shardPath, project);
    if (!existsSync(projectDir)) {
      continue;
    }
    const files = listRelativeFiles(projectDir);
    if (files.length > 0) {
      projects.set(project, files);
    }
  }

  return projects;
}

/**
 * Merge sharded VR screenshots into a single output directory with strict collision checking.
 *
 * @param {{
 *   shardsDir: string;
 *   outputDir: string;
 *   expectedShards?: number;
 *   summaryPath?: string;
 * }} options
 */
function mergeVrScreenshots(options) {
  const shardsDir = resolve(options.shardsDir);
  const outputDir = resolve(options.outputDir);
  const { expectedShards, summaryPath } = options;

  if (!existsSync(shardsDir)) {
    throw new Error(`Shards directory does not exist: ${shardsDir}`);
  }

  const shardNames = readdirSync(shardsDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort((a, b) => a.localeCompare(b));

  if (expectedShards !== undefined && shardNames.length !== expectedShards) {
    throw new Error(
      `Expected ${expectedShards} screenshot shard directories under ${shardsDir}, found ${shardNames.length}: [${shardNames.join(', ')}]`,
    );
  }

  /** @type {Map<string, Map<string, string[]>>} shardName -> (project -> files) */
  const shardData = new Map();
  /** @type {Set<string>} */
  const allProjects = new Set();

  for (const shardName of shardNames) {
    const projects = readShardProjects(shardName, join(shardsDir, shardName));
    shardData.set(shardName, projects);
    for (const project of projects.keys()) {
      allProjects.add(project);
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
        `### VR Screenshot Merge Failed\n\nDetected **${collisions.length}** duplicate filename collision(s) across shards:\n\n${collisions
          .slice(0, 20)
          .map(c => `- \`${c.project}/${c.file}\` (${c.firstShard}, ${c.secondShard})`)
          .join('\n')}\n`,
      );
    }

    throw new Error(errorMessage);
  }

  rmSync(outputDir, { recursive: true, force: true });
  mkdirSync(outputDir, { recursive: true });

  /** @type {Record<string, { path: string }>} */
  const report = {};
  /** @type {Record<string, number>} */
  const projectTotals = {};
  let totalFiles = 0;

  for (const project of sortedProjects) {
    const projectOutputDir = join(outputDir, project);
    mkdirSync(projectOutputDir, { recursive: true });
    let projectTotal = 0;

    for (const shardName of shardNames) {
      const files = shardData.get(shardName)?.get(project) ?? [];
      for (const relFile of files) {
        const srcPath = join(shardsDir, shardName, project, ...relFile.split('/'));
        const dstPath = join(projectOutputDir, ...relFile.split('/'));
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
  /** @type {{ shardsDir?: string, outputDir?: string, expectedShards?: number }} */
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
    } else {
      throw new Error(`Unknown or incomplete argument: ${arg}`);
    }
  }

  if (!parsed.shardsDir || !parsed.outputDir) {
    throw new Error(
      'Usage: node merge-vr-screenshots.js --shards-dir <dir> --output-dir <dir> [--expected-shards <N>]',
    );
  }

  return /** @type {{ shardsDir: string, outputDir: string, expectedShards?: number }} */ (parsed);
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
