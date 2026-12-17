import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { readYamlFile } from 'nx/src/utils/fileutils';

type PipelineStep = {
  env: Record<string, string>;
  bash: string;
};

const pipeline = readYamlFile<{
  extends: { parameters: { stages: { jobs: { steps: PipelineStep[] }[] }[] } };
}>(resolve(__dirname, '../../../azure-pipelines.create-experimental-branch.yml'));
const steps = pipeline.extends.parameters.stages[0].jobs[0].steps.filter(step => step.bash?.includes('\n'));
const featureNameExpression = '${{ parameters.featureName }}';
const repository = 'example/workflow-test';

/** Resolves pipeline parameters and variables in a step's environment in a single pass. */
function getEnvironment(step: PipelineStep, featureName: string) {
  return Object.fromEntries(
    Object.entries(step.env).map(([name, value]) => {
      const resolved = value.replace(
        /\$\{\{\s*(.*?)\s*\}\}|\$\((.*?)\)/g,
        (_, expression: string | undefined, variable: string | undefined) => {
          switch (expression ?? variable) {
            case 'parameters.featureName':
              return featureName;
            case 'createToken.GITHUB_APP_TOKEN':
              return 'unused-test-token';
            case 'Build.Repository.Name':
              return repository;
            default:
              throw new Error(`Unresolved pipeline expression in ${name}: ${expression ?? variable}`);
          }
        },
      );
      return [name, resolved];
    }),
  );
}

// Runs the real pipeline Bash scripts with PATH restricted to a temporary directory containing a fake gh.
// The fake records arguments and returns simulated responses; no GitHub requests or branch changes occur.
describe('create-experimental-branch pipeline', () => {
  let directory: string;
  let callsPath: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'experimental-branch-'));
    callsPath = join(directory, 'gh-calls');
    writeFileSync(callsPath, '');
    writeFileSync(
      join(directory, 'gh'),
      `#!/bin/bash
printf '%s\\0' "$@" >> "$GH_CALLS"
printf '\\0' >> "$GH_CALLS"
if [[ "$1" != api ]]; then
  exit 2
fi
case "$2" in
  repos/${repository}/branches/master)
    if [[ "$MASTER_LOOKUP_FAILS" == true ]]; then
      printf '%s\\n' 'gh: API rate limit exceeded (HTTP 403)' >&2
      exit 1
    fi
    printf '%s' test-master-sha
    ;;
  repos/${repository}/git/refs)
    if [[ "$BRANCH_EXISTS" == true ]]; then
      printf '%s\\n' 'gh: Reference already exists (HTTP 422)' >&2
      exit 1
    fi
    exit 0
    ;;
  *)
    exit 2
    ;;
esac
`,
      { mode: 0o700 },
    );
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  function runStep(
    index: number,
    featureName: string,
    failure?: 'master-lookup' | 'branch-exists',
    sourceBranch = 'refs/heads/master',
  ) {
    const script = steps[index].bash;
    if (script.includes('${{')) {
      throw new Error('Pipeline expressions must not be interpolated into the shell script');
    }
    const result = spawnSync('/bin/bash', ['--noprofile', '--norc', '-e', '-o', 'pipefail', '-c', script], {
      cwd: directory,
      encoding: 'utf8',
      timeout: 5000,
      env: {
        PATH: directory,
        ...getEnvironment(steps[index], featureName),
        GH_CALLS: callsPath,
        BRANCH_EXISTS: String(failure === 'branch-exists'),
        MASTER_LOOKUP_FAILS: String(failure === 'master-lookup'),
        BUILD_SOURCEBRANCH: sourceBranch,
      },
    });
    if (result.error) {
      throw result.error;
    }
    return result;
  }

  function getCalls() {
    return readFileSync(callsPath, 'utf8')
      .split('\0\0')
      .filter(Boolean)
      .map(call => call.split('\0'));
  }

  it('passes the feature or branch name as environment data', () => {
    expect(steps).toHaveLength(2);
    expect(getEnvironment(steps[0], 'foo-bar')).toEqual({ FEATURE_NAME: 'foo-bar' });
    expect(getEnvironment(steps[1], 'foo-bar')).toEqual({
      GH_TOKEN: 'unused-test-token',
      REPOSITORY: repository,
      BRANCH_NAME: 'experimental/foo-bar',
    });
    for (const step of steps) {
      expect(step.bash).not.toContain(featureNameExpression);
    }
    expect(steps[1].env.GH_TOKEN).toBe('$(createToken.GITHUB_APP_TOKEN)');
  });

  it.each(['a', '123', 'foo-bar', 'feature-123'])('creates the expected branch for %s', featureName => {
    expect(runStep(0, featureName).status).toBe(0);
    expect(runStep(1, featureName).status).toBe(0);
    expect(getCalls()).toEqual([
      ['api', `repos/${repository}/branches/master`, '--template', '{{.commit.sha}}'],
      [
        'api',
        `repos/${repository}/git/refs`,
        '-f',
        `ref=refs/heads/experimental/${featureName}`,
        '-f',
        'sha=test-master-sha',
      ],
    ]);
  });

  it.each(['', 'Foo', 'foo bar', '-foo', 'foo-', 'foo--bar', 'foo/bar', 'foo_bar', '"foo"', 'foo\nbar', 'foo;bar'])(
    'rejects invalid input %j before branch creation',
    featureName => {
      const validation = runStep(0, featureName);
      if (validation.status === 0) {
        runStep(1, featureName);
      }
      expect(validation.status).toBe(1);
      expect(validation.stdout).toContain('##vso[task.logissue type=error]Invalid feature name');
      expect(getCalls()).toEqual([]);
    },
  );

  it.each(['foo$(printf injected)', 'foo`printf injected`', 'foo"; printf injected; #'])(
    'keeps shell-like input %j literal in both steps',
    featureName => {
      const validation = runStep(0, featureName);
      expect(validation.status).toBe(1);
      expect(validation.stdout).toContain(`Invalid feature name '${featureName}'`);
      expect(getCalls()).toEqual([]);

      // Exercise the second step independently so it cannot reintroduce input parsing.
      expect(runStep(1, featureName).status).toBe(0);
      expect(getCalls()[1]).toEqual([
        'api',
        `repos/${repository}/git/refs`,
        '-f',
        `ref=refs/heads/experimental/${featureName}`,
        '-f',
        'sha=test-master-sha',
      ]);
    },
  );

  it('rejects execution outside master before making GitHub API calls', () => {
    const validation = runStep(0, 'foo-bar', undefined, 'refs/heads/experimental/other');
    expect(validation.status).toBe(1);
    expect(validation.stdout).toContain('This pipeline must run from master.');
    expect(getCalls()).toEqual([]);
  });

  it('reports a failed master SHA lookup without attempting branch creation', () => {
    expect(runStep(0, 'foo-bar').status).toBe(0);
    const creation = runStep(1, 'foo-bar', 'master-lookup');
    expect(creation.status).toBe(1);
    expect(creation.stderr).toContain('API rate limit exceeded');
    expect(getCalls()).toEqual([['api', `repos/${repository}/branches/master`, '--template', '{{.commit.sha}}']]);
  });

  it('reports the GitHub error when a branch already exists', () => {
    expect(runStep(0, 'foo-bar').status).toBe(0);
    const creation = runStep(1, 'foo-bar', 'branch-exists');
    expect(creation.status).toBe(1);
    expect(creation.stderr).toContain('Reference already exists');
    expect(getCalls()).toEqual([
      ['api', `repos/${repository}/branches/master`, '--template', '{{.commit.sha}}'],
      ['api', `repos/${repository}/git/refs`, '-f', 'ref=refs/heads/experimental/foo-bar', '-f', 'sha=test-master-sha'],
    ]);
  });
});
