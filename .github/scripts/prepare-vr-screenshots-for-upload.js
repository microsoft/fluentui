// @ts-check

const { join, posix } = require('node:path');
const { existsSync, cpSync, mkdirSync, readdirSync, writeFileSync } = require('node:fs');
const { createProjectGraphAsync } = require('@nx/devkit');

module.exports = main;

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
 *
 * @param {import('../../scripts/triage-bot/src/types.ts').GithubScriptsParams & {
 *   config: {
 *     projects: string[];
 *     partitionIndex?: number;
 *     totalPartitions?: number;
 *     expectedProjects?: string[];
 *     shardIndex?: number;
 *   };
 * }} options
 * @returns
 */
async function main(options) {
  const rootDir = 'screenshots';
  const reportPath = join(rootDir, 'screenshots-report.json');
  const graph = await createProjectGraphAsync();

  mkdirSync(rootDir, { recursive: true });

  /** @type {Record<string, { files: string[], count: number }>} */
  const shardProjects = {};

  /**
   * @type {{[project_name:string]:{path:string}}}
   */
  const report = options.config.projects.reduce((acc, project) => {
    const projectConfig = graph.nodes[project];
    const screenshotsPath = join(projectConfig.data.root, 'dist/screenshots');

    if (!existsSync(screenshotsPath)) {
      return acc;
    }

    const files = listRelativeFiles(screenshotsPath);
    if (!hasPngFiles(files)) {
      return acc;
    }

    const destinationFolder = join(rootDir, project);

    mkdirSync(destinationFolder, { recursive: true });

    cpSync(screenshotsPath, destinationFolder, {
      recursive: true,
    });

    console.info(`✅ ${screenshotsPath} contents copied to ${destinationFolder} (${files.length} files)`);
    acc[project] = { path: project };
    shardProjects[project] = { files, count: files.length };
    return acc;
  }, /** @type {{[project_name:string]: {path:string}}} */ ({}));

  writeFileSync(reportPath, JSON.stringify(report, null, 2));

  const partitionIndex = options.config.partitionIndex ?? options.config.shardIndex;
  if (partitionIndex !== undefined) {
    const totalPartitions = options.config.totalPartitions ?? 2;
    const expectedProjects = Array.isArray(options.config.expectedProjects)
      ? Array.from(new Set(options.config.expectedProjects.filter(Boolean))).sort(compareCodeUnit)
      : [];

    /** @type {string[]} */
    const emptyExpectedProjects = [];
    for (const expectedProject of expectedProjects) {
      const entry = shardProjects[expectedProject];
      if (!entry || !hasPngFiles(entry.files)) {
        shardProjects[expectedProject] = { files: [], count: 0 };
        emptyExpectedProjects.push(expectedProject);
      }
    }

    const manifestPath = join(rootDir, 'shard-manifest.json');
    const manifest = {
      partitionIndex,
      totalPartitions,
      expectedProjects,
      projects: shardProjects,
    };
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    console.info(`✅ Wrote shard manifest to ${manifestPath}`);

    if (emptyExpectedProjects.length > 0) {
      throw new Error(
        `Shard ${partitionIndex}/${totalPartitions} produced 0 screenshots for scheduled expectedProjects: [${emptyExpectedProjects.join(
          ', ',
        )}]. Storywright may have exited 0 after a processor error.`,
      );
    }
  }

  return rootDir;
}
