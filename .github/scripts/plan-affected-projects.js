'use strict';

const { execFileSync } = require('node:child_process');
const { appendFileSync, existsSync } = require('node:fs');
const { isDeepStrictEqual, parseArgs } = require('node:util');
const { selectShardProjects } = require('./shard-affected-projects');

const versions = ['17', '18'];
const ritShardCount = 4;
const targets = {
  main: ['build', 'test', 'lint', 'type-check', 'test-ssr', 'verify-packaging', 'verify-bundle-isolation', 'attw'],
  integration: ['test-integration'],
  e2e: ['e2e'],
};
for (const version of versions) {
  targets[`e2e${version}`] = [`test-rit--${version}--e2e`];
  targets[`test${version}`] = [`test-rit--${version}--type-check`, `test-rit--${version}--test`];
}
const vrtTargets = { vrt: ['test-vr'] };
const vrtProjects = [...Array(4).fill('vr-tests-react-components'), 'vr-tests', 'vr-tests-web-components'];
const apps = {
  docsite: ['public-docsite'],
  'playground-tokens': ['react-storybook-addon-playground', 'tokens'],
  storybooks: ['vr-tests-react-components', 'chart-web-components'],
};
const appProjects = Object.values(apps).flat();
const ritE2eExclude = ['react-19-tests-v9', 'react-charting', 'react'];
const ritTestExclude = ['react-19-tests-v9'];

function shards(total) {
  return Array.from({ length: total }, (_, shard) => ({ shard }));
}

// Keep these browser shards in sync with packages/web-components/playwright.config.ts.
function browser(project, total) {
  return shards(total).map(({ shard }) => ({
    project,
    label: total === 1 ? project : `${project}-${shard + 1}/${total}`,
    shard: total === 1 ? '' : `${shard + 1}/${total}`,
  }));
}

// Legacy workers receive these identities without project lists and select their own targets.
const layout = {
  main: shards(6),
  integration: shards(1),
  apps: Object.keys(apps).map(label => ({ label })),
  react: shards(4),
  wc: [
    ...browser('chromium-csr', 2),
    ...browser('chromium-ssr', 1),
    ...browser('firefox-csr', 4),
    ...browser('firefox-ssr', 2),
    ...browser('webkit-csr', 2),
    ...browser('webkit-ssr', 2),
  ],
  rit: versions.flatMap(version => shards(ritShardCount).map(row => ({ 'react-version': version, ...row }))),
  vrt: vrtProjects.map((_, partition) => ({ partition })),
};
const ciGroups = ['main', 'integration', 'apps', 'react', 'wc', 'rit'];

function validSha(sha) {
  return typeof sha === 'string' && /^[a-f0-9]{40}$/i.test(sha) && !/^0+$/.test(sha);
}

function isRootDoc(path, isProjectRoot) {
  if (path === 'README.md') {
    return true;
  }
  if (!path.startsWith('docs/') || !path.endsWith('.md')) {
    return false;
  }
  const segments = path.split('/');
  return segments.slice(0, -1).every((_, index) => !isProjectRoot(segments.slice(0, index + 1).join('/')));
}

/** Classify git's NUL-delimited --name-status output without loading Nx or parsing filenames as lines. */
function classifyDiff({ base, head, diff, isProjectRoot = () => false }) {
  const fallback = { mode: 'legacy', forceAll: true };
  if (!validSha(base) || !validSha(head) || !diff || !diff.endsWith('\0')) {
    return fallback;
  }
  const fields = diff.slice(0, -1).split('\0');
  let docsOnly = true;
  let legacy = false;
  for (let i = 0; i < fields.length; ) {
    const status = fields[i++];
    const count = /^[RC]\d+$/.test(status) ? 2 : 1;
    if (!/^(?:[AMDT]|[RC]\d+)$/.test(status)) {
      return fallback;
    }
    if (status !== 'A' && status !== 'M') {
      legacy = true;
    }
    for (let n = 0; n < count; n++) {
      const path = fields[i++];
      if (!path || path.split('/').some(segment => !segment || segment === '.' || segment === '..')) {
        return fallback;
      }
      // Workflow edits no longer invalidate every Nx target via namedInputs.default.
      if (path.startsWith('.github/workflows/')) {
        return fallback;
      }
      if (isRootDoc(path, isProjectRoot)) {
        continue;
      }
      docsOnly = false;
      if (
        !path.includes('/') ||
        /^(?:\.github\/scripts|\.yarn|\.storybook|tools\/workspace-plugin|scripts)\//.test(path)
      ) {
        legacy = true;
      }
    }
  }
  return { mode: legacy ? 'legacy' : docsOnly ? 'docs' : 'planned', forceAll: false };
}

function classifyCheckout(base, head) {
  if (!validSha(base) || !validSha(head)) {
    return classifyDiff({ base, head });
  }
  try {
    const git = args => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    const mergeBase = git(['merge-base', base, head]).trim();
    const diff = git(['diff', '--name-status', '-z', '--find-renames', mergeBase, head, '--']);
    return classifyDiff({
      base,
      head,
      diff,
      isProjectRoot: dir => existsSync(`${dir}/project.json`) || existsSync(`${dir}/package.json`),
    });
  } catch {
    console.warn('Unable to classify the Git diff. Running all legacy workers.');
    return { mode: 'legacy', forceAll: true };
  }
}

function checkNames(names) {
  if (
    !Array.isArray(names) ||
    names.some(name => typeof name !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(name))
  ) {
    throw new Error('Invalid project name or project list');
  }
  if (new Set(names).size !== names.length) {
    throw new Error('Duplicate project names');
  }
  return names;
}

function showProjects(targetNames = [], forceAll = false) {
  const { NX_BASE: base, NX_HEAD: head } = process.env;
  if (!forceAll && (!validSha(base) || !validSha(head))) {
    throw new Error('Missing or invalid NX_BASE or NX_HEAD');
  }
  const args = [
    'nx',
    'show',
    'projects',
    ...(forceAll ? [] : ['--affected', `--base=${base}`, `--head=${head}`]),
    ...targetNames.flatMap(name => ['-t', name]),
    '--json',
    '--verbose=false',
  ];
  const output = execFileSync('yarn', args, { encoding: 'utf8', env: { ...process.env, NX_VERBOSE_LOGGING: 'false' } });
  return JSON.parse(output);
}

function getAffected(
  workflow,
  query = showProjects,
  readGraph = started => require('@nx/devkit').readCachedProjectGraph(started),
) {
  const groups = workflow === 'vrt' ? vrtTargets : targets;
  const started = Date.now();
  const names = checkNames(query());
  let targetLists;
  try {
    const graph = readGraph(started);
    if (!graph?.nodes) {
      throw new Error('Missing project graph');
    }
    targetLists = new Map(
      names.map(name => {
        const projectTargets = graph.nodes[name]?.data?.targets;
        if (!projectTargets || typeof projectTargets !== 'object' || Array.isArray(projectTargets)) {
          throw new Error(`Missing target data for ${name}`);
        }
        return [name, projectTargets];
      }),
    );
  } catch {
    console.warn('Fresh Nx project graph unavailable. Querying affected projects for each target group.');
    return Object.fromEntries(Object.entries(groups).map(([key, list]) => [key, checkNames(query(list))]));
  }
  return Object.fromEntries(
    Object.entries(groups).map(([key, list]) => [
      key,
      names.filter(name => list.some(target => Object.hasOwn(targetLists.get(name), target))),
    ]),
  );
}

function checkVrtProjects(names) {
  for (const name of checkNames(names)) {
    if (!vrtProjects.includes(name)) {
      throw new Error(`Unmapped test-vr project: ${name}`);
    }
  }
}

// Both planning and worker-local detection use the same selector. In legacy mode only
// the target groups needed by the current worker are queried.
function selectWorkerProjects(group, row, lookup) {
  const { shard, 'react-version': version } = row;
  const select = (key, options) => selectShardProjects(checkNames(lookup(key)), { shard, ...options }).join(',');
  switch (group) {
    case 'main':
      return {
        projects: select('main', {
          total: layout.main.length,
          heavy: [
            'react-components',
            'react-headless-components-preview',
            'react',
            'react-charting',
            'react-table',
            'react-menu',
            'react-combobox',
            'web-components',
          ],
        }),
      };
    case 'integration':
      return { projects: select('integration', { total: 1 }) };
    case 'apps':
      return { projects: select('e2e', { total: 1, shard: 0, includeOnly: apps[row.label] }) };
    case 'react':
      return {
        projects: select('e2e', {
          total: layout.react.length,
          exclude: ['web-components', ...appProjects],
          heavy: ['react-headless-components-preview', 'react-examples', 'react-menu', 'react-table', 'react-combobox'],
          coLocate: [{ follower: 'react', anchor: 'react-examples' }],
        }),
      };
    case 'wc':
      return { projects: select('e2e', { total: 1, shard: 0, includeOnly: ['web-components'] }) };
    case 'rit':
      return {
        e2e_projects: select(`e2e${version}`, {
          total: ritShardCount,
          exclude: ritE2eExclude,
          solo: ['react-headless-components-preview'],
          heavy: ['react-examples', 'react-menu', 'react-combobox', 'react-table', 'rit-tests-v8'],
        }),
        test_projects: select(`test${version}`, {
          total: ritShardCount,
          exclude: ritTestExclude,
          heavy: [
            'react-combobox',
            'react-headless-components-preview',
            'react-components',
            'react-table',
            'react-menu',
          ],
        }),
      };
    case 'vrt': {
      const names = lookup('vrt');
      checkVrtProjects(names);
      const project = vrtProjects[row.partition];
      return { projects: names.includes(project) ? project : '' };
    }
    default:
      throw new Error(`Invalid worker group: ${group}`);
  }
}

function makePlan(groups, affected, mode) {
  const plan = { plan_version: 1, mode };
  for (const group of groups) {
    const include = [];
    for (const row of layout[group]) {
      if (mode === 'legacy') {
        include.push({ ...row });
      } else {
        const selection = selectWorkerProjects(group, row, key => affected[key]);
        if (Object.values(selection).some(Boolean)) {
          include.push({ ...row, ...selection });
        }
      }
    }
    plan[`${group}_matrix`] = { include };
    plan[`has_${group}`] = include.length > 0;
  }
  if (groups.includes('vrt')) {
    const rows = plan.vrt_matrix.include;
    plan.vrt_count = rows.length;
    plan.planned_partitions =
      mode === 'legacy' ? {} : Object.fromEntries(rows.map(row => [row.partition, [row.projects]]));
  }
  validatePlan(plan, affected);
  return plan;
}

function planCiMatrices(affected, mode = 'planned') {
  return makePlan(ciGroups, affected, mode);
}

function planVrtMatrix(projects, mode = 'planned') {
  return makePlan(['vrt'], { vrt: projects }, mode);
}

function createPlan(workflow, classification, loadAffected = getAffected) {
  if (!['ci', 'vrt'].includes(workflow) || !['docs', 'legacy', 'planned'].includes(classification)) {
    throw new Error('Missing or invalid workflow or diff classification');
  }
  const mode = classification === 'legacy' ? 'legacy' : 'planned';
  const empty = Object.fromEntries(Object.keys(workflow === 'vrt' ? vrtTargets : targets).map(key => [key, []]));
  const affected = classification === 'planned' ? loadAffected(workflow) : empty;
  return workflow === 'vrt' ? planVrtMatrix(affected.vrt, mode) : planCiMatrices(affected, mode);
}

function validatePlan(plan, affected) {
  if (plan.plan_version !== 1 || !['planned', 'legacy'].includes(plan.mode)) {
    throw new Error('Invalid plan version or mode');
  }
  const vrt = Object.hasOwn(plan, 'vrt_matrix');
  const groups = vrt ? ['vrt'] : ciGroups;
  const keys = [
    'mode',
    'plan_version',
    ...groups.flatMap(group => [`has_${group}`, `${group}_matrix`]),
    ...(vrt ? ['vrt_count', 'planned_partitions'] : []),
  ];
  if (!isDeepStrictEqual(Object.keys(plan).sort(), keys.sort())) {
    throw new Error('Missing or unexpected plan outputs');
  }
  const rows = {};
  for (const group of groups) {
    const matrix = plan[`${group}_matrix`];
    const include = matrix?.include;
    if (
      !Array.isArray(include) ||
      !isDeepStrictEqual(matrix, { include }) ||
      plan[`has_${group}`] !== include.length > 0
    ) {
      throw new Error(`Invalid matrix or has_${group} flag`);
    }
    if (plan.mode === 'legacy') {
      if (!isDeepStrictEqual(include, layout[group])) {
        throw new Error(`Incomplete legacy matrix: ${group}`);
      }
      continue;
    }
    const identities = new Set();
    const fields = group === 'rit' ? ['e2e_projects', 'test_projects'] : ['projects'];
    for (const row of include) {
      const identity = Object.fromEntries(Object.entries(row).filter(([key]) => !fields.includes(key)));
      const index = layout[group].findIndex(item => isDeepStrictEqual(item, identity));
      if (index < 0 || identities.has(index) || !fields.some(key => row[key])) {
        throw new Error(`Invalid, empty or duplicate ${group} row`);
      }
      identities.add(index);
      for (const key of fields) {
        if (typeof row[key] !== 'string') {
          throw new Error(`Missing ${key} in ${group}`);
        }
        checkNames(row[key] ? row[key].split(',') : []);
      }
    }
    rows[group] = include;
  }
  if (vrt) {
    const expected = {};
    if (plan.mode === 'planned') {
      checkVrtProjects(affected.vrt);
      vrtProjects.forEach((name, index) => {
        if (affected.vrt.includes(name)) {
          expected[index] = [name];
        }
      });
      if (
        rows.vrt.length !== Object.keys(expected).length ||
        rows.vrt.some(row => row.projects !== expected[row.partition]?.[0])
      ) {
        throw new Error('Incorrect VRT partition assignment');
      }
    }
    if (!isDeepStrictEqual(plan.planned_partitions, expected) || plan.vrt_count !== plan.vrt_matrix.include.length) {
      throw new Error('Invalid planned partitions');
    }
    return;
  }
  if (plan.mode === 'legacy') {
    return;
  }

  function verifyCoverage(group, expected, selected, key = 'projects') {
    const actual = selected.flatMap(row => (row[key] ? row[key].split(',') : []));
    if (!isDeepStrictEqual(checkNames(actual).sort(), [...checkNames(expected)].sort())) {
      throw new Error(`Incomplete ${group} coverage`);
    }
  }
  verifyCoverage('main', affected.main, rows.main);
  verifyCoverage('integration', affected.integration, rows.integration);
  for (const version of versions) {
    const selected = rows.rit.filter(row => row['react-version'] === version);
    const e2e = affected[`e2e${version}`].filter(name => !ritE2eExclude.includes(name));
    const tests = affected[`test${version}`].filter(name => !ritTestExclude.includes(name));
    verifyCoverage('RIT E2E', e2e, selected, 'e2e_projects');
    verifyCoverage('RIT test', tests, selected, 'test_projects');
  }
  const wcCount = affected.e2e.includes('web-components') ? layout.wc.length : 0;
  if (rows.wc.length !== wcCount || rows.wc.some(row => row.projects !== 'web-components')) {
    throw new Error('Incomplete web-components browser coverage');
  }
  for (const row of rows.apps) {
    if (row.projects.split(',').some(name => !apps[row.label].includes(name))) {
      throw new Error('Incorrect Playwright app assignment');
    }
  }
  if (rows.react.some(row => row.projects.split(',').some(name => appProjects.includes(name)))) {
    throw new Error('Playwright app scheduled for Cypress');
  }
  verifyCoverage('E2E', affected.e2e, [...rows.react, ...rows.apps, ...rows.wc.slice(0, 1)]);
}

function writeOutputs(values) {
  const lines = Object.entries(values).map(
    ([key, value]) => `${key}=${typeof value === 'string' ? value : JSON.stringify(value)}\n`,
  );
  appendFileSync(process.env.GITHUB_OUTPUT, lines.join(''));
}

function main() {
  const {
    values: { classify, workflow, worker },
  } = parseArgs({
    options: { classify: { type: 'boolean' }, workflow: { type: 'string' }, worker: { type: 'string' } },
  });
  const { NX_BASE, NX_HEAD, CLASSIFICATION, MATRIX, FORCE_ALL } = process.env;
  if (classify) {
    const { mode, forceAll } = classifyCheckout(NX_BASE, NX_HEAD);
    writeOutputs({ mode, force_all: forceAll });
    return;
  }
  if (worker) {
    const row = JSON.parse(MATRIX);
    if (!layout[worker]?.some(item => isDeepStrictEqual(item, row)) || !['true', 'false'].includes(FORCE_ALL)) {
      throw new Error('Missing or invalid legacy worker inputs');
    }
    const groups = worker === 'vrt' ? vrtTargets : targets;
    writeOutputs(selectWorkerProjects(worker, row, key => showProjects(groups[key], FORCE_ALL === 'true')));
    return;
  }
  const plan = createPlan(workflow, CLASSIFICATION);
  writeOutputs(plan);
  const summary = [`### ${workflow.toUpperCase()} affected workers (${CLASSIFICATION})`, ''];
  for (const group of workflow === 'vrt' ? ['vrt'] : ciGroups) {
    summary.push(`- ${group}: ${plan[`${group}_matrix`].include.length}/${layout[group].length}`);
  }
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary.join('\n')}\n`);
}

if (require.main === module) {
  main();
}

module.exports = {
  classifyDiff,
  createPlan,
  getAffected,
  planCiMatrices,
  planVrtMatrix,
  validatePlan,
  selectWorkerProjects,
};
