'use strict';

const { execFileSync } = require('node:child_process');
const { existsSync, readdirSync, readFileSync, writeFileSync } = require('node:fs');
const { dirname, join, relative, resolve } = require('node:path');

const POLICY_VERSION = 2;
const WORKSPACE_ROOT = resolve(__dirname, '../../..');
const MANIFEST_PATH = join(__dirname, 'policy-manifest.json');

const EXCLUDED_PROJECTS = new Set(['react-migration-v0-v9', 'react-migration-v8-v9', 'theme-designer']);
const EXCLUDED_PROJECT_PATTERNS = [/^react-storybook-addon(?:-|$)/];
const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'lib',
  'lib-commonjs',
  'lib-amd',
  'temp',
  'coverage',
  '.git',
  '.nx',
]);

function compareAscii(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function toPosix(filePath) {
  return filePath.replace(/\\/g, '/');
}

function walkProjectJsonFiles(baseDir, results = []) {
  if (!existsSync(baseDir)) {
    return results;
  }
  const entries = readdirSync(baseDir, { withFileTypes: true }).sort((a, b) => compareAscii(a.name, b.name));
  for (const entry of entries) {
    if (SKIP_DIRS.has(entry.name)) {
      continue;
    }
    const fullPath = join(baseDir, entry.name);
    if (entry.isDirectory()) {
      walkProjectJsonFiles(fullPath, results);
    } else if (entry.isFile() && entry.name === 'project.json') {
      results.push(fullPath);
    }
  }
  return results;
}

function collectCandidateProjectFiles(workspaceRoot) {
  const candidates = walkProjectJsonFiles(join(workspaceRoot, 'packages/react-components'));
  const tokensProject = join(workspaceRoot, 'packages/tokens/project.json');
  if (existsSync(tokensProject)) {
    candidates.push(tokensProject);
  }
  return candidates.sort(compareAscii);
}

function isExcludedProjectName(name) {
  return EXCLUDED_PROJECTS.has(name) || EXCLUDED_PROJECT_PATTERNS.some(pattern => pattern.test(name));
}

function isCleanRelativePath(value) {
  if (typeof value !== 'string' || !value || value.startsWith('/') || value.endsWith('/')) {
    return false;
  }
  const parts = value.split('/');
  return parts.every(part => part && part !== '.' && part !== '..');
}

function listTrackedFiles(workspaceRoot, paths) {
  if (!paths.length) {
    return [];
  }
  const stdout = execFileSync('git', ['ls-files', '-z', '--', ...paths], {
    cwd: workspaceRoot,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return stdout.split('\0').filter(Boolean).map(toPosix);
}

function isEligibleForBuildJs(projectDir, projectJson) {
  const tags = Array.isArray(projectJson.tags) ? projectJson.tags : [];
  if (tags.includes('ships-amd')) {
    return false;
  }

  const targets = projectJson.targets ?? {};
  const buildTarget = targets.build;
  const buildJsTarget = targets['build-js'];

  // Exclude packages with non-standard build/build-js assets (e.g., dist/styles.css or
  // generated subpath package.json in react-components and react-jsx-runtime).
  const buildAssets = buildTarget?.options?.assets;
  const buildJsAssets = buildJsTarget?.options?.assets;
  if (
    (Array.isArray(buildAssets) && buildAssets.length > 0) ||
    (Array.isArray(buildJsAssets) && buildJsAssets.length > 0)
  ) {
    return false;
  }

  // Exclude packages with custom outputPathRoot, moduleOutput, executor, or outputs on build-js.
  const outputPathRoot = buildJsTarget?.options?.outputPathRoot ?? buildTarget?.options?.outputPathRoot;
  if (outputPathRoot !== undefined && outputPathRoot !== '{projectRoot}') {
    return false;
  }
  if (buildJsTarget?.options?.moduleOutput !== undefined || buildTarget?.options?.moduleOutput !== undefined) {
    return false;
  }
  if (buildJsTarget?.executor && buildJsTarget.executor !== '@fluentui/workspace-plugin:build-js') {
    return false;
  }
  if (buildJsTarget?.outputs !== undefined || buildJsTarget?.cache === false) {
    return false;
  }

  // Standard SWC two-directory JS producer requires src/ and .swcrc.
  return existsSync(join(projectDir, 'src')) && existsSync(join(projectDir, '.swcrc'));
}

function hasZeroOutputTargetConfig(targetConfig) {
  if (!targetConfig) {
    return true;
  }
  if (targetConfig.cache === false) {
    return false;
  }
  if (Array.isArray(targetConfig.outputs) && targetConfig.outputs.length > 0) {
    return false;
  }
  return true;
}

function generatePolicyManifest({ workspaceRoot = WORKSPACE_ROOT } = {}) {
  const projectFiles = collectCandidateProjectFiles(workspaceRoot);
  const seenProjects = new Set();
  const rawTasks = new Map();
  const allFileOutputs = [];

  for (const projectFile of projectFiles) {
    const projectDir = dirname(projectFile);
    const packageJsonFile = join(projectDir, 'package.json');
    if (!existsSync(packageJsonFile)) {
      continue;
    }

    const projectJson = JSON.parse(readFileSync(projectFile, 'utf8'));
    // Ensure package.json parses cleanly (mirrors workspace-plugin getTaskBuilderConfig).
    JSON.parse(readFileSync(packageJsonFile, 'utf8'));

    const projectName = projectJson.name;
    const tags = Array.isArray(projectJson.tags) ? projectJson.tags : [];

    // Fail-closed eligibility: vNext library projects only, never stories or excluded projects.
    if (
      typeof projectName !== 'string' ||
      !projectName ||
      projectJson.projectType !== 'library' ||
      !tags.includes('vNext') ||
      tags.includes('type:stories') ||
      isExcludedProjectName(projectName)
    ) {
      continue;
    }

    if (seenProjects.has(projectName)) {
      throw new Error(`Duplicate project name in policy scan: ${projectName}`);
    }
    seenProjects.add(projectName);

    const projectRoot = toPosix(relative(workspaceRoot, projectDir));
    if (!isCleanRelativePath(projectRoot)) {
      throw new Error(`Invalid projectRoot for ${projectName}: ${projectRoot}`);
    }

    const targets = projectJson.targets ?? {};

    // `build` is explicitly excluded because it owns tracked `etc/*.api.md` API reports.

    if (isEligibleForBuildJs(projectDir, projectJson)) {
      const outputs = [`${projectRoot}/lib`, `${projectRoot}/lib-commonjs`];
      rawTasks.set(`${projectName}:build-js`, {
        kind: 'files',
        projectRoot,
        outputs,
        requiredOutputs: [...outputs],
      });
      allFileOutputs.push(...outputs);
    }

    if (existsSync(join(projectDir, 'tsconfig.json')) && hasZeroOutputTargetConfig(targets['type-check'])) {
      rawTasks.set(`${projectName}:type-check`, {
        kind: 'success-only',
        projectRoot,
        outputs: [],
        requiredOutputs: [],
      });
    }

    const hasEslintConfig = ['eslint.config.js', 'eslint.config.cjs', 'eslint.config.mjs'].some(name =>
      existsSync(join(projectDir, name)),
    );
    if (hasEslintConfig && hasZeroOutputTargetConfig(targets.lint)) {
      rawTasks.set(`${projectName}:lint`, {
        kind: 'success-only',
        projectRoot,
        outputs: [],
        requiredOutputs: [],
      });
    }

    const hasJestConfig = ['jest.config.js', 'jest.config.cjs', 'jest.config.ts'].some(name =>
      existsSync(join(projectDir, name)),
    );
    if (hasJestConfig && hasZeroOutputTargetConfig(targets.test)) {
      rawTasks.set(`${projectName}:test`, {
        kind: 'success-only',
        projectRoot,
        outputs: [],
        requiredOutputs: [],
      });
    }
  }

  // Assert output directories are strictly non-overlapping across the entire manifest.
  const sortedOutputs = [...allFileOutputs].sort(compareAscii);
  for (let i = 1; i < sortedOutputs.length; i++) {
    const prev = sortedOutputs[i - 1];
    const curr = sortedOutputs[i];
    if (curr === prev || curr.startsWith(`${prev}/`)) {
      throw new Error(`Overlapping output paths detected: "${prev}" and "${curr}"`);
    }
  }

  // Verify via `git ls-files` that ZERO declared output paths intersect tracked files.
  const trackedConflicts = listTrackedFiles(workspaceRoot, sortedOutputs);
  if (trackedConflicts.length > 0) {
    throw new Error(`Declared cache outputs intersect tracked git files: ${trackedConflicts.slice(0, 10).join(', ')}`);
  }

  const tasks = {};
  for (const taskId of [...rawTasks.keys()].sort(compareAscii)) {
    if (taskId.endsWith(':build')) {
      throw new Error(`Refusing to register forbidden build target: ${taskId}`);
    }
    tasks[taskId] = rawTasks.get(taskId);
  }

  return {
    policyVersion: POLICY_VERSION,
    tasks,
  };
}

function formatPolicyManifest(manifest) {
  return JSON.stringify(manifest, null, 2) + '\n';
}

function summarizeManifest(manifest) {
  const projects = new Set();
  const byTarget = {};
  for (const taskId of Object.keys(manifest.tasks)) {
    const sep = taskId.lastIndexOf(':');
    const project = taskId.slice(0, sep);
    const target = taskId.slice(sep + 1);
    projects.add(project);
    byTarget[target] = (byTarget[target] ?? 0) + 1;
  }
  return {
    policyVersion: manifest.policyVersion,
    projects: projects.size,
    tasks: Object.keys(manifest.tasks).length,
    byTarget,
  };
}

function main(argv = process.argv.slice(2)) {
  let mode = 'write';
  for (const arg of argv) {
    if (arg === '--check') {
      mode = 'check';
    } else if (arg === '--write') {
      mode = 'write';
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  const manifest = generatePolicyManifest({ workspaceRoot: WORKSPACE_ROOT });
  const formatted = formatPolicyManifest(manifest);
  const summary = summarizeManifest(manifest);

  if (mode === 'check') {
    if (!existsSync(MANIFEST_PATH)) {
      throw new Error(`Policy manifest missing at ${MANIFEST_PATH}. Run generate-policy-manifest.js --write.`);
    }
    const current = readFileSync(MANIFEST_PATH, 'utf8');
    let canonicalCurrent = null;
    try {
      canonicalCurrent = formatPolicyManifest(JSON.parse(current));
    } catch {
      canonicalCurrent = null;
    }
    if (canonicalCurrent !== formatted) {
      throw new Error(
        `Policy manifest at ${MANIFEST_PATH} is out of date. Run: node .github/scripts/nx-cache/generate-policy-manifest.js --write`,
      );
    }
    console.log(JSON.stringify({ status: 'ok', mode: 'check', ...summary }));
    return;
  }

  writeFileSync(MANIFEST_PATH, formatted, 'utf8');
  console.log(JSON.stringify({ status: 'written', mode: 'write', path: MANIFEST_PATH, ...summary }));
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = {
  POLICY_VERSION,
  MANIFEST_PATH,
  EXCLUDED_PROJECTS,
  EXCLUDED_PROJECT_PATTERNS,
  generatePolicyManifest,
  formatPolicyManifest,
  summarizeManifest,
};
