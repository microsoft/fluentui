/* eslint-disable @typescript-eslint/naming-convention -- Asserts GitHub Actions snake_case matrix/output keys */
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

import { readYamlFile } from 'nx/src/utils/fileutils';

const {
  classifyDiff,
  createPlan,
  getAffected,
  planCiMatrices,
  planVrtMatrix,
  validatePlan,
  selectWorkerProjects,
} = require(resolve(__dirname, '../../../.github/scripts/plan-affected-projects.js'));
const { selectShardProjects } = require(resolve(__dirname, '../../../.github/scripts/shard-affected-projects.js'));

const base = '1'.repeat(40);
const head = '2'.repeat(40);
const empty = { main: [], integration: [], e2e: [], e2e17: [], test17: [], e2e18: [], test18: [] };

describe('diff classifier', () => {
  it('only fast-paths proven root documentation', () => {
    const diff = 'M\0README.md\0A\0docs/guide.md\0M\0docs/architecture/file with spaces.md\0';
    expect(classifyDiff({ base, head, diff }).mode).toBe('docs');
    expect(classifyDiff({ base, head, diff, isProjectRoot: (dir: string) => dir === 'docs/architecture' }).mode).toBe(
      'planned',
    );
    for (const file of ['packages/react/README.md', 'apps/docsite/docs/index.md', 'docs/example.ts', 'docs/page.mdx']) {
      expect(classifyDiff({ base, head, diff: `${diff}M\0${file}\0` }).mode).toBe('planned');
    }
  });

  it.each([
    'yarn.lock',
    '.yarnrc.yml',
    'package.json',
    'nx.json',
    'tsconfig.base.all.json',
    'eslint.config.js',
    '.github/workflows/pr.yml',
    '.github/workflows/pr-vrt.yml',
    '.github/scripts/example.js',
    'tools/workspace-plugin/src/index.ts',
    'scripts/github/project.json',
  ])('uses static workers on a change to %s', file => {
    expect(classifyDiff({ base, head, diff: `M\0${file}\0` }).mode).toBe('legacy');
  });

  it('forces all targets on workflow changes even when Nx no longer treats pr.yml as a shared input', () => {
    const diff = 'D\0docs/old.md\0M\0.github/workflows/pr.yml\0';
    expect(classifyDiff({ base, head, diff })).toEqual({ mode: 'legacy', forceAll: true });
  });

  it.each(['R100\0docs/a.md\0docs/b.md\0', 'D\0README.md\0', 'T\0docs/a.md\0', 'M\0docs/file.md', ''])(
    'fails closed on unsupported or incomplete diff %j',
    diff => {
      expect(classifyDiff({ base, head, diff }).mode).toBe('legacy');
    },
  );

  it.each([{}, { base }, { head }, { base: '0'.repeat(40), head }])('requires both SHAs: %j', shas => {
    expect(classifyDiff({ ...shas, diff: 'M\0README.md\0' })).toEqual({ mode: 'legacy', forceAll: true });
  });
});

describe('Nx target selection', () => {
  it('reads the graph populated by one affected query, including inferred targets', () => {
    const query = jest.fn(() => ['react-button', 'no-tests']);
    const readGraph = jest.fn(() => ({
      nodes: {
        'react-button': { data: { targets: { build: {}, e2e: {}, 'test-rit--18--type-check': {} } } },
        'no-tests': { data: { targets: {} } },
      },
    }));
    expect(getAffected('ci', query, readGraph)).toEqual({
      ...empty,
      main: ['react-button'],
      e2e: ['react-button'],
      test18: ['react-button'],
    });
    expect(query).toHaveBeenCalledTimes(1);
    expect(readGraph).toHaveBeenCalledWith(expect.any(Number));
  });

  it('falls back to all seven target queries when the graph is missing or stale', () => {
    const query = jest.fn((targets: string[] = []) => (targets.includes('test-integration') ? [] : ['react-menu']));
    const result = getAffected('ci', query, () => ({ nodes: {} }));
    expect(result.integration).toEqual([]);
    expect(result.test17).toEqual(['react-menu']);
    expect(query).toHaveBeenCalledTimes(8);
  });

  it('runs only test-vr in the VRT fallback and propagates failed queries', () => {
    const readGraph = () => {
      throw new Error('cache unavailable');
    };
    const query = jest.fn(() => ['vr-tests']);
    expect(getAffected('vrt', query, readGraph)).toEqual({ vrt: ['vr-tests'] });
    expect(query).toHaveBeenLastCalledWith(['test-vr']);
    expect(() => getAffected('ci', () => null, readGraph)).toThrow();
    const failedQuery = (targets?: string[]) => {
      if (targets) {
        throw new Error('Nx failed');
      }
      return [];
    };
    expect(() => getAffected('ci', failedQuery, readGraph)).toThrow('Nx failed');
  });
});

describe('pre-matrix CI routing', () => {
  it('emits no workers for docs and retains every legacy row for a global diff', () => {
    const loadAffected = jest.fn();
    const docs = createPlan('ci', 'docs', loadAffected);
    const legacy = createPlan('ci', 'legacy', loadAffected);
    for (const [group, count] of Object.entries({ main: 6, integration: 1, apps: 3, react: 4, wc: 13, rit: 8 })) {
      expect(docs[`has_${group}`]).toBe(false);
      expect(docs[`${group}_matrix`]).toEqual({ include: [] });
      expect(legacy[`has_${group}`]).toBe(true);
      expect(legacy[`${group}_matrix`].include).toHaveLength(count);
    }
    expect(legacy.mode).toBe('legacy');
    expect(docs.plan_version).toBe(1);
    expect(createPlan('vrt', 'docs', loadAffected).has_vrt).toBe(false);
    expect(createPlan('vrt', 'legacy', loadAffected).vrt_count).toBe(6);
    expect(() => createPlan('ci', '', loadAffected)).toThrow();
    expect(loadAffected).not.toHaveBeenCalled();
  });

  it('schedules only affected React button groups', () => {
    const projects = ['react-button'];
    const plan = planCiMatrices({ ...empty, main: projects, e2e: projects, test18: projects });
    expect(plan.main_matrix.include).toEqual([{ shard: 0, projects: 'react-button' }]);
    expect(plan.react_matrix.include).toEqual([{ shard: 0, projects: 'react-button' }]);
    expect(plan.rit_matrix.include).toEqual([
      { 'react-version': '18', shard: 0, e2e_projects: '', test_projects: 'react-button' },
    ]);
    expect(plan.has_apps || plan.has_integration || plan.has_wc).toBe(false);
  });

  it('keeps every Playwright browser shard for a WC-only change', () => {
    const plan = planCiMatrices({ ...empty, e2e: ['web-components'] });
    expect(plan.has_react || plan.has_apps).toBe(false);
    expect(plan.wc_matrix.include.map((row: { label: string }) => row.label)).toEqual([
      'chromium-csr-1/2',
      'chromium-csr-2/2',
      'chromium-ssr',
      'firefox-csr-1/4',
      'firefox-csr-2/4',
      'firefox-csr-3/4',
      'firefox-csr-4/4',
      'firefox-ssr-1/2',
      'firefox-ssr-2/2',
      'webkit-csr-1/2',
      'webkit-csr-2/2',
      'webkit-ssr-1/2',
      'webkit-ssr-2/2',
    ]);
  });

  it('matches worker sharding for a full affected set and separates apps from Cypress', () => {
    const heavy = [
      'react-components',
      'react-headless-components-preview',
      'react',
      'react-charting',
      'react-table',
      'react-menu',
      'react-combobox',
      'web-components',
    ];
    const apps = [
      'public-docsite',
      'tokens',
      'react-storybook-addon-playground',
      'vr-tests-react-components',
      'chart-web-components',
    ];
    const all = [...heavy, ...apps, 'react-examples', 'react-button', 'react-theme', 'react-utilities'];
    const affected = { ...empty, main: all, integration: ['react-button'], e2e: all };
    const plan = planCiMatrices(affected);
    for (let shard = 0; shard < 6; shard++) {
      const expected = selectShardProjects(all, { total: 6, shard, heavy });
      expect(plan.main_matrix.include[shard].projects).toBe(expected.join(','));
    }
    for (let shard = 0; shard < 4; shard++) {
      const expected = selectShardProjects(all, {
        total: 4,
        shard,
        exclude: ['web-components', ...apps],
        heavy: ['react-headless-components-preview', 'react-examples', 'react-menu', 'react-table', 'react-combobox'],
        coLocate: [{ follower: 'react', anchor: 'react-examples' }],
      });
      expect(plan.react_matrix.include[shard].projects).toBe(expected.join(','));
    }
    expect(plan.integration_matrix.include[0].projects).toBe('react-button');
    expect(plan.apps_matrix.include.map((row: { projects: string }) => row.projects)).toEqual([
      'public-docsite',
      'react-storybook-addon-playground,tokens',
      'chart-web-components,vr-tests-react-components',
    ]);
    expect(selectWorkerProjects('main', { shard: 1 }, () => all).projects).toBe(plan.main_matrix.include[1].projects);
  });

  it('unions separate RIT E2E and test shards per version, with the existing exclusions and solo project', () => {
    const plan = planCiMatrices({
      ...empty,
      e2e17: ['react', 'react-charting', 'react-19-tests-v9', 'react-headless-components-preview', 'react-menu'],
      test17: ['react-19-tests-v9', 'react'],
      test18: ['react-table', 'react-menu', 'react-combobox'],
    });
    expect(plan.rit_matrix.include).toEqual([
      { 'react-version': '17', shard: 0, e2e_projects: 'react-headless-components-preview', test_projects: 'react' },
      { 'react-version': '17', shard: 1, e2e_projects: 'react-menu', test_projects: '' },
      { 'react-version': '18', shard: 0, e2e_projects: '', test_projects: 'react-combobox' },
      { 'react-version': '18', shard: 1, e2e_projects: '', test_projects: 'react-table' },
      { 'react-version': '18', shard: 2, e2e_projects: '', test_projects: 'react-menu' },
    ]);
  });

  it.each(['', '-flag', 'a,b', 'react test', 'a\nb', '../foo', 'a*', 'a:build', '$(echo bad)'])(
    'rejects invalid project name %j before partitioning',
    project => {
      expect(() => planCiMatrices({ ...empty, main: [project] })).toThrow(/project name/i);
    },
  );

  it('rejects empty, duplicate, missing and malformed rows and inconsistent flags', () => {
    const affected = { ...empty, main: ['a', 'b'] };
    const plan = planCiMatrices(affected);
    const [a, b] = plan.main_matrix.include;
    for (const include of [
      [a],
      [a, a],
      [a, { ...b, projects: 'a' }],
      [a, { ...b, projects: '' }],
      [a, { ...b, shard: 6 }],
    ]) {
      expect(() => validatePlan({ ...plan, main_matrix: { include } }, affected)).toThrow();
    }
    expect(() => validatePlan({ ...plan, has_main: false }, affected)).toThrow();
    expect(() => validatePlan({ ...plan, plan_version: 2 }, affected)).toThrow();
  });

  it('retains the original VRT partition IDs and rejects unmapped targets', () => {
    expect(planVrtMatrix([]).planned_partitions).toEqual({});
    expect(planVrtMatrix(['vr-tests-web-components']).planned_partitions).toEqual({ 5: ['vr-tests-web-components'] });
    expect(planVrtMatrix(['vr-tests']).planned_partitions).toEqual({ 4: ['vr-tests'] });
    const plan = planVrtMatrix(['vr-tests-react-components', 'vr-tests-web-components']);
    expect(plan.vrt_matrix.include.map((row: { partition: number }) => row.partition)).toEqual([0, 1, 2, 3, 5]);
    expect(planVrtMatrix(undefined, 'legacy').vrt_matrix.include).toHaveLength(6);
    expect(() => planVrtMatrix(['unmapped'])).toThrow(/test-vr/);
    expect(() => selectWorkerProjects('vrt', { partition: 4 }, () => ['unmapped'])).toThrow(/test-vr/);
  });
});

describe('required-check results', () => {
  const workflows = ['pr', 'pr-vrt'].map(name =>
    readYamlFile<{ jobs: Record<string, { steps: { run: string; env: Record<string, string> }[] }> }>(
      resolve(__dirname, `../../../.github/workflows/${name}.yml`),
    ),
  );

  it.each([
    ['main', 'MAIN', 'main-matrix'],
    ['main', 'INTEGRATION', 'main-integration'],
    ['react-major-versions-integration', 'RIT', 'react-major-versions-integration-matrix'],
    ['e2e', 'APPS', 'e2e-apps'],
    ['e2e', 'WC', 'e2e-web-components'],
    ['e2e', 'REACT', 'e2e-react'],
    ['merge_vrt_screenshots', 'VRT', 'generate_vrt_screenshots'],
  ])('checks %s using the actual workflow shell (%s)', (job, group, worker) => {
    const step = (workflows[0].jobs[job] ?? workflows[1].jobs[job]).steps[0];
    expect(step.env[`HAS_${group}`]).toBe(`\${{ needs.plan.outputs.has_${group.toLowerCase()} }}`);
    expect(step.env[`${group}_RESULT`]).toBe(`\${{ needs.${worker}.result }}`);
    const defaults = Object.fromEntries(
      Object.keys(step.env).map(key => [key, key.startsWith('HAS_') ? 'true' : 'success']),
    );
    function run(overrides: Record<string, string>) {
      const env = { ...defaults, PLAN_VERSION: '1', PLAN_MODE: 'planned', ...overrides };
      return spawnSync('/bin/bash', ['-e', '-c', step.run], { env }).status;
    }
    for (const has of ['true', 'false', '']) {
      for (const result of ['success', 'skipped', 'failure', 'cancelled', '']) {
        const pass = (has === 'true' && result === 'success') || (has === 'false' && result === 'skipped');
        expect(run({ [`HAS_${group}`]: has, [`${group}_RESULT`]: result })).toBe(pass ? 0 : 1);
      }
    }
    expect(run({ PLAN_VERSION: '' })).toBe(1);
    expect(run({ PLAN_VERSION: '2' })).toBe(1);
    expect(run({ PLAN_MODE: '' })).toBe(1);
    expect(run({ PLAN_MODE: 'legacy' })).toBe(0);
    expect(run({ PLAN_RESULT: 'failure' })).toBe(1);
    expect(run({ PLAN_RESULT: 'cancelled' })).toBe(1);
    if (job === 'main') {
      expect(run({ HYGIENE_RESULT: 'skipped' })).toBe(1);
    }
  });
});
