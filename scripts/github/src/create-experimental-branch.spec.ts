import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { readYamlFile } from 'nx/src/utils/fileutils';

type WorkflowStep = {
  env: Record<string, string>;
  run: string;
};

const workflow = readYamlFile<{ jobs: Record<string, { steps: WorkflowStep[] }> }>(
  resolve(__dirname, '../../../.github/workflows/create-experimental-branch.yml'),
);
const steps = workflow.jobs['create-branch'].steps;
const featureNameExpression = '${{ github.event.inputs.feature-name }}';
const repository = 'example/workflow-test';

/** Resolves the step's environment using the workflow dispatch inputs and secrets. */
function getEnvironment(step: WorkflowStep, featureName: string) {
  return Object.fromEntries(
    Object.entries(step.env).map(([name, value]) => {
      const resolved = value.replace(/\$\{\{\s*(.*?)\s*\}\}/g, (_, expression: string) => {
        switch (expression) {
          case 'github.event.inputs.feature-name':
            return featureName;
          case 'secrets.GITHUB_TOKEN':
            return 'unused-test-token';
          default:
            throw new Error(`Unresolved workflow expression in ${name}: ${expression}`);
        }
      });
      return [name, resolved];
    }),
  );
}

describe('create-experimental-branch workflow', () => {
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
    printf '%s' test-master-sha
    ;;
  repos/${repository}/branches/experimental/*)
    [[ "$BRANCH_EXISTS" == true ]]
    ;;
  repos/${repository}/git/refs)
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

  function runStep(index: number, featureName: string, branchExists = false) {
    const script = steps[index].run;
    if (script.includes('${{')) {
      throw new Error('Workflow expressions must not be interpolated into the shell script');
    }
    const result = spawnSync('/bin/bash', ['--noprofile', '--norc', '-e', '-o', 'pipefail', '-c', script], {
      cwd: directory,
      encoding: 'utf8',
      timeout: 5000,
      env: {
        PATH: directory,
        GITHUB_REPOSITORY: repository,
        ...getEnvironment(steps[index], featureName),
        GH_CALLS: callsPath,
        BRANCH_EXISTS: String(branchExists),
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

  it('passes the feature and branch names as environment data', () => {
    expect(steps).toHaveLength(2);
    expect(getEnvironment(steps[0], 'foo-bar')).toEqual({ FEATURE_NAME: 'foo-bar' });
    expect(getEnvironment(steps[1], 'foo-bar')).toEqual({
      GH_TOKEN: 'unused-test-token',
      BRANCH_NAME: 'experimental/foo-bar',
    });
    for (const step of steps) {
      expect(step.run).not.toContain(featureNameExpression);
    }
    expect(steps[1].env.GH_TOKEN).toBe('${{ secrets.GITHUB_TOKEN }}');
  });

  it.each(['a', '123', 'foo-bar', 'feature-123'])('creates the expected branch for %s', featureName => {
    expect(runStep(0, featureName).status).toBe(0);
    expect(runStep(1, featureName).status).toBe(0);
    expect(getCalls()).toEqual([
      ['api', `repos/${repository}/branches/experimental/${featureName}`, '--silent'],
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
      expect(validation.stdout).toContain('::error::Invalid feature name');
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
      expect(getCalls()[2]).toEqual([
        'api',
        `repos/${repository}/git/refs`,
        '-f',
        `ref=refs/heads/experimental/${featureName}`,
        '-f',
        'sha=test-master-sha',
      ]);
    },
  );

  it('rejects an existing branch without looking up master or creating a ref', () => {
    expect(runStep(0, 'foo-bar').status).toBe(0);
    const creation = runStep(1, 'foo-bar', true);
    expect(creation.status).toBe(1);
    expect(creation.stdout).toContain("::error::Branch 'experimental/foo-bar' already exists.");
    expect(getCalls()).toEqual([['api', `repos/${repository}/branches/experimental/foo-bar`, '--silent']]);
  });
});
