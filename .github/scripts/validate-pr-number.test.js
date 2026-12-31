// @ts-check
/* eslint-disable @typescript-eslint/naming-convention -- Fixtures mirror GitHub API and webhook field names. */

const { mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { getOctokit } = require('@actions/github');
const { Context } = require('@actions/github/lib/context');
const validatePrNumber = require('./validate-pr-number');

/**
 * @param {string} [headRepository]
 */
function createFixture(headRepository = 'contributor/fluentui') {
  const directory = mkdtempSync(join(tmpdir(), 'fluentui-pr-validation-'));
  const filePath = join(directory, 'pr.txt');
  writeFileSync(filePath, '42\n');

  const workflowRun = {
    id: 123,
    event: 'pull_request',
    repository: { full_name: 'microsoft/fluentui' },
    head_repository: { full_name: headRepository },
    head_branch: 'feature',
    head_sha: 'a'.repeat(40),
    pull_requests: [],
  };
  const pr = {
    number: 42,
    base: { repo: { full_name: 'microsoft/fluentui' }, ref: 'master' },
    head: {
      repo: { full_name: headRepository },
      ref: workflowRun.head_branch,
      sha: workflowRun.head_sha,
    },
  };
  const context = new Context();
  context.eventName = 'workflow_run';
  context.payload = { workflow_run: workflowRun };
  Object.defineProperty(context, 'repo', { get: () => ({ owner: 'microsoft', repo: 'fluentui' }) });

  /** @type {{ input: string; init?: RequestInit }[]} */
  const calls = [];
  /** @type {typeof fetch} */
  const fetchRequest = async (input, init) => {
    calls.push({ input: String(input), init });
    return new Response(JSON.stringify(pr), { headers: { 'content-type': 'application/json' } });
  };
  const github = getOctokit('test-token', { request: { fetch: fetchRequest } });

  return {
    filePath,
    directory,
    workflowRun,
    pr,
    calls,
    options: { filePath, github, context },
  };
}

describe('validate-pr-number', () => {
  const fixtures = [];
  const originalInfo = console.info;

  beforeAll(() => {
    console.info = () => {};
  });

  afterEach(() => {
    for (const fixture of fixtures.splice(0)) {
      rmSync(fixture.directory, { recursive: true, force: true });
    }
  });

  afterAll(() => {
    console.info = originalInfo;
  });

  function fixture(headRepository) {
    const value = createFixture(headRepository);
    fixtures.push(value);
    return value;
  }

  it('accepts a fork PR with an empty association list and calls the destination PR endpoint', async () => {
    const value = fixture();
    writeFileSync(value.filePath, ' \t42\r\n');

    await expect(validatePrNumber(value.options)).resolves.toBe(42);
    expect(value.calls).toHaveLength(1);
    expect(value.calls[0].input).toMatch(/\/repos\/microsoft\/fluentui\/pulls\/42$/);
  });

  it('accepts same-repository PRs in populated run associations', async () => {
    const value = fixture('microsoft/fluentui');
    value.workflowRun.pull_requests = [{ number: 7 }, { number: 42 }];

    await expect(validatePrNumber(value.options)).resolves.toBe(42);
  });

  it('accepts null PR associations and validates the selected PR source identity', async () => {
    const value = fixture();
    value.workflowRun.pull_requests = null;

    await expect(validatePrNumber(value.options)).resolves.toBe(42);
    expect(value.calls).toHaveLength(1);
  });

  it('does not require a unique PR for a shared source branch and SHA', async () => {
    for (const [prNumber, baseRef] of [
      [42, 'master'],
      [43, 'release/9'],
    ]) {
      const value = fixture();
      value.pr.number = prNumber;
      value.pr.base.ref = baseRef;
      writeFileSync(value.filePath, String(prNumber));

      await expect(validatePrNumber(value.options)).resolves.toBe(prNumber);
      expect(value.calls).toHaveLength(1);
    }
  });

  it('rejects non-canonical or unsafe PR numbers before making an API request', async () => {
    for (const text of ['', '0', '-42', '+42', '42.0', '4.2e1', '0x2a', '042', '9007199254740992', '42\n43']) {
      const value = fixture();
      writeFileSync(value.filePath, text);

      await expect(validatePrNumber(value.options)).rejects.toThrow('not a valid PR number');
      expect(value.calls).toHaveLength(0);
    }
  });

  it('rejects mismatched destination repositories and populated associations before the API request', async () => {
    const wrongRepository = fixture();
    wrongRepository.workflowRun.repository.full_name = 'other/fluentui';
    await expect(validatePrNumber(wrongRepository.options)).rejects.toThrow('run repository does not match');
    expect(wrongRepository.calls).toHaveLength(0);

    const wrongAssociation = fixture();
    wrongAssociation.workflowRun.pull_requests = [{ number: 7 }];
    await expect(validatePrNumber(wrongAssociation.options)).rejects.toThrow('not associated with the workflow run');
    expect(wrongAssociation.calls).toHaveLength(0);
  });

  it('rejects missing source metadata and an invalid event before the API request', async () => {
    for (const property of ['head_repository', 'head_branch', 'head_sha', 'pull_requests']) {
      const value = fixture();
      delete value.workflowRun[property];
      await expect(validatePrNumber(value.options)).rejects.toThrow();
      expect(value.calls).toHaveLength(0);
    }

    const invalidAssociations = fixture();
    invalidAssociations.workflowRun.pull_requests = 'not-an-array';
    await expect(validatePrNumber(invalidAssociations.options)).rejects.toThrow(
      'PR association metadata is missing or invalid',
    );
    expect(invalidAssociations.calls).toHaveLength(0);

    const value = fixture();
    value.workflowRun.event = 'push';
    await expect(validatePrNumber(value.options)).rejects.toThrow('pull_request workflow_run event');
    expect(value.calls).toHaveLength(0);
  });

  it('rejects base/head repository, source branch, and SHA mismatches', async () => {
    const mutations = [
      [pr => (pr.base.repo.full_name = 'other/fluentui'), /base repository does not match/],
      [pr => (pr.head.repo.full_name = 'other/fluentui'), /head repository does not match/],
      [pr => (pr.head.repo = null), /head repository does not match/],
      [pr => (pr.head.ref = 'other-feature'), /head branch does not match/],
      [pr => (pr.head.sha = 'b'.repeat(40)), /does not match workflow run head SHA/],
    ];

    for (const [mutate, error] of mutations) {
      const value = fixture();
      mutate(value.pr);
      await expect(validatePrNumber(value.options)).rejects.toThrow(error);
    }
  });

  it('surfaces missing artifacts and API failures', async () => {
    const missingFile = fixture();
    missingFile.options.filePath = join(missingFile.directory, 'missing.txt');
    await expect(validatePrNumber(missingFile.options)).rejects.toThrow('ENOENT');
    expect(missingFile.calls).toHaveLength(0);

    const apiFailure = fixture();
    apiFailure.options.github.rest.pulls.get = async () => {
      throw new Error('GitHub API unavailable');
    };
    await expect(validatePrNumber(apiFailure.options)).rejects.toThrow('GitHub API unavailable');
  });
});
