// @ts-check

const { join, posix } = require('node:path');
const { existsSync, cpSync, mkdirSync, readdirSync, writeFileSync } = require('node:fs');
const { createProjectGraphAsync } = require('@nx/devkit');

module.exports = main;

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
 *
 * @param {import('../../scripts/triage-bot/src/types.ts').GithubScriptsParams & {config:{projects:string[], shardIndex?: number}} } options
 * @returns
 */
async function main(options) {
  const rootDir = 'screenshots';
  const reportPath = join(rootDir, 'screenshots-report.json');
  const graph = await createProjectGraphAsync();

  mkdirSync(rootDir, { recursive: true });

  /** @type {Record<string, { count: number, files: string[] }>} */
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
    if (files.length === 0) {
      return acc;
    }

    const destinationFolder = join(rootDir, project);

    mkdirSync(destinationFolder, { recursive: true });

    cpSync(screenshotsPath, destinationFolder, {
      recursive: true,
    });

    console.info(`✅ ${screenshotsPath} contents copied to ${destinationFolder} (${files.length} files)`);
    acc[project] = { path: project };
    shardProjects[project] = { count: files.length, files };
    return acc;
  }, /** @type {{[project_name:string]: {path:string}}} */ ({}));

  writeFileSync(reportPath, JSON.stringify(report, null, 2));

  if (options.config.shardIndex !== undefined) {
    const manifestPath = join(rootDir, 'shard-manifest.json');
    const manifest = {
      shard: options.config.shardIndex,
      projects: shardProjects,
    };
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    console.info(`✅ Wrote shard manifest to ${manifestPath}`);
  }

  return rootDir;
}
