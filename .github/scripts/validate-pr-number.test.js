// @ts-check
/* eslint-disable @typescript-eslint/naming-convention -- Fixtures mirror GitHub API and webhook field names. */

const assert = require('node:assert/strict');
const { mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { after, afterEach, before, describe, it } = require('node:test');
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

  before(() => {
    console.info = () => {};
  });

  afterEach(() => {
    for (const fixture of fixtures.splice(0)) {
      rmSync(fixture.directory, { recursive: true, force: true });
    }
  });

  after(() => {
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

    assert.equal(await validatePrNumber(value.options), 42);
    assert.equal(value.calls.length, 1);
    assert.match(value.calls[0].input, /\/repos\/microsoft\/fluentui\/pulls\/42$/);
  });

  it('accepts same-repository PRs in populated run associations', async () => {
    const value = fixture('microsoft/fluentui');
    value.workflowRun.pull_requests = [{ number: 7 }, { number: 42 }];

    assert.equal(await validatePrNumber(value.options), 42);
  });

  it('accepts null PR associations and validates the selected PR source identity', async () => {
    const value = fixture();
    value.workflowRun.pull_requests = null;

    assert.equal(await validatePrNumber(value.options), 42);
    assert.equal(value.calls.length, 1);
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

      assert.equal(await validatePrNumber(value.options), prNumber);
      assert.equal(value.calls.length, 1);
    }
  });

  it('rejects non-canonical or unsafe PR numbers before making an API request', async () => {
    for (const text of ['', '0', '-42', '+42', '42.0', '4.2e1', '0x2a', '042', '9007199254740992', '42\n43']) {
      const value = fixture();
      writeFileSync(value.filePath, text);

      await assert.rejects(validatePrNumber(value.options), /not a valid PR number/);
      assert.equal(value.calls.length, 0);
    }
  });

  it('rejects mismatched destination repositories and populated associations before the API request', async () => {
    const wrongRepository = fixture();
    wrongRepository.workflowRun.repository.full_name = 'other/fluentui';
    await assert.rejects(validatePrNumber(wrongRepository.options), /run repository does not match/);
    assert.equal(wrongRepository.calls.length, 0);

    const wrongAssociation = fixture();
    wrongAssociation.workflowRun.pull_requests = [{ number: 7 }];
    await assert.rejects(validatePrNumber(wrongAssociation.options), /not associated with the workflow run/);
    assert.equal(wrongAssociation.calls.length, 0);
  });

  it('rejects missing source metadata and an invalid event before the API request', async () => {
    for (const property of ['head_repository', 'head_branch', 'head_sha', 'pull_requests']) {
      const value = fixture();
      delete value.workflowRun[property];
      await assert.rejects(validatePrNumber(value.options));
      assert.equal(value.calls.length, 0);
    }

    const invalidAssociations = fixture();
    invalidAssociations.workflowRun.pull_requests = 'not-an-array';
    await assert.rejects(
      validatePrNumber(invalidAssociations.options),
      /PR association metadata is missing or invalid/,
    );
    assert.equal(invalidAssociations.calls.length, 0);

    const value = fixture();
    value.workflowRun.event = 'push';
    await assert.rejects(validatePrNumber(value.options), /pull_request workflow_run event/);
    assert.equal(value.calls.length, 0);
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
      await assert.rejects(validatePrNumber(value.options), error);
    }
  });

  it('surfaces missing artifacts and API failures', async () => {
    const missingFile = fixture();
    missingFile.options.filePath = join(missingFile.directory, 'missing.txt');
    await assert.rejects(validatePrNumber(missingFile.options), { code: 'ENOENT' });
    assert.equal(missingFile.calls.length, 0);

    const apiFailure = fixture();
    apiFailure.options.github.rest.pulls.get = async () => {
      throw new Error('GitHub API unavailable');
    };
    await assert.rejects(validatePrNumber(apiFailure.options), /GitHub API unavailable/);
  });
});
