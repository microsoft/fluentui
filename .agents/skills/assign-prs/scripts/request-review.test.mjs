import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { requestReview } from './request-review.mjs';

const user = (login, id = `user:${login}`) => ({ __typename: 'User', id, login });
const team = (slug, org = 'org', id = `team:${org}/${slug}`) => ({
  __typename: 'Team',
  id,
  slug,
  organization: { login: org },
});
const existing = user('existing');
const queue = team('queue');
const added = user('added');
const options = { repo: 'org/repo', number: 42, login: added.login, account: 'operator' };
const testToken = 'test-account-credential';
const timestamp = '2026-12-03T14:00:00Z';
const removal = (reviewer, overrides = {}) => ({
  id: `removed:${reviewer.id}`,
  createdAt: timestamp,
  actor: { login: 'operator' },
  requestedReviewer: reviewer,
  ...overrides,
});
const review = (author, teams = [], submittedAt = timestamp) => ({
  id: `review:${author.id}`,
  submittedAt,
  author,
  onBehalfOf: { nodes: teams, pageInfo: { hasNextPage: false } },
});

function fixture({
  before = [existing, queue],
  after = [...before, added],
  priorEvents = [],
  events = [],
  reviews = [],
  mutationError,
  graphqlError,
  account = 'operator',
  failRead,
  environment = {},
  tokenValue = testToken,
  tokenError,
  switchAccountBeforeMutation = false,
  serverDate = 'Thu, 03 Dec 2026 14:00:00 GMT',
  headerNewline = '\r\n',
} = {}) {
  const calls = [];
  const records = [];
  const authCalls = [];
  const apiContexts = [];
  const mutationAccounts = [];
  let activeAccount = account;
  let attempted = false;
  const gh = (args, input, env) => {
    if (args[0] === 'auth') {
      assert.deepEqual(args, ['auth', 'token', '--hostname', 'github.com']);
      authCalls.push(args);
      if (tokenError) {
        throw new Error(tokenError);
      }
      return tokenValue;
    }
    assert.deepEqual(args.slice(0, 3), ['api', '--hostname', 'github.com']);
    const identity = () => (env.GH_TOKEN ? (env.GH_TOKEN === testToken ? account : 'wrong') : activeAccount);
    apiContexts.push({ args, env, account: identity() });
    if (args[3] === 'user') {
      assert.deepEqual(args.slice(3), ['user']);
      return JSON.stringify({ login: identity() });
    }
    const { query, variables } = JSON.parse(input);
    const mutation = /^\s*mutation\b/.test(query);
    assert.deepEqual(args.slice(3), ['graphql', '--input', '-', ...(mutation ? [] : ['--include'])]);
    calls.push({ query, variables });
    if (mutation) {
      assert.deepEqual(variables, { input: { pullRequestId: 'pr:42', userLogins: ['added'], union: true } });
      assert.deepEqual(
        records[0].before.map(reviewer => reviewer.id),
        before.map(reviewer => reviewer.id),
      );
      attempted = true;
      if (switchAccountBeforeMutation) {
        activeAccount = 'someone-else';
      }
      mutationAccounts.push(identity());
      if (mutationError) {
        throw new Error(mutationError);
      }
      return JSON.stringify(
        graphqlError
          ? { errors: [{ message: graphqlError }] }
          : { data: { requestReviewsByLogin: { clientMutationId: null } } },
      );
    }
    assert.equal(variables.owner, 'org');
    assert.equal(variables.name, 'repo');
    assert.equal(variables.number, 42);
    const field = ['reviewRequests', 'timelineItems', 'reviews'].find(candidate => query.includes(`${candidate}(`));
    if (failRead?.(field, attempted)) {
      throw new Error(`Cannot read ${field}`);
    }
    const all =
      field === 'reviewRequests'
        ? (attempted ? after : before).map(requestedReviewer => ({ requestedReviewer }))
        : field === 'timelineItems'
        ? attempted
          ? [...priorEvents, ...events]
          : priorEvents
        : reviews;
    const offset = Number(variables.endCursor ?? 0);
    const nodes = all.slice(offset, offset + 100);
    const body = JSON.stringify({
      data: {
        viewer: { login: identity() },
        repository: {
          pullRequest: {
            id: 'pr:42',
            [field]: {
              nodes,
              pageInfo: { hasNextPage: offset + 100 < all.length, endCursor: String(offset + 100) },
            },
          },
        },
      },
    });
    const date = typeof serverDate === 'function' ? serverDate(field, variables.endCursor, attempted) : serverDate;
    return [
      'HTTP/2.0 200 OK',
      ...(date === undefined ? [] : [`Date: ${date}`]),
      'Content-Type: application/json',
      '',
      body,
    ].join(headerNewline);
  };
  return {
    calls,
    records,
    authCalls,
    apiContexts,
    mutationAccounts,
    activeAccount: () => activeAccount,
    run: (overrides = {}) =>
      requestReview({ ...options, ...overrides }, { gh, environment, record: value => records.push(value) }),
  };
}

test('adds only the approved user with union:true and preserves existing individuals and teams', () => {
  const api = fixture();
  const result = api.run();
  assert.equal(result.exitCode, 0);
  assert.equal(result.status, 'assigned');
  assert.deepEqual(result.disappearances, []);
  assert.deepEqual(result.before, [
    { type: 'User', id: existing.id, name: 'existing' },
    { type: 'Team', id: queue.id, name: 'org/queue' },
  ]);
  assert.deepEqual(
    result.after.map(reviewer => reviewer.id),
    [existing.id, queue.id, added.id],
  );
  assert.equal(api.calls.filter(call => /^\s*mutation\b/.test(call.query)).length, 1);
  assert.equal(api.records.length, 2);
  assert.deepEqual(api.records[1].after, result.after);
});

test('pins the active account credential across a shared account switch immediately before mutation', () => {
  const environment = { GH_HOST: 'other.example', GH_DEBUG: 'api', DEBUG: '1' };
  const api = fixture({
    environment,
    switchAccountBeforeMutation: true,
    after: [queue, added],
    events: [removal(existing)],
  });
  const result = api.run();
  assert.equal(api.activeAccount(), 'someone-else');
  assert.deepEqual(api.mutationAccounts, ['operator']);
  assert.equal(api.authCalls.length, 1);
  assert.equal(api.apiContexts[0].args[3], 'user');
  for (const context of api.apiContexts) {
    assert.equal(context.env, api.apiContexts[0].env);
    assert.equal(context.env.GH_TOKEN, testToken);
    assert.equal(context.env.GH_HOST, 'github.com');
    assert.equal(context.env.GH_DEBUG, undefined);
    assert.equal(context.env.DEBUG, undefined);
  }
  assert.deepEqual(environment, { GH_HOST: 'other.example', GH_DEBUG: 'api', DEBUG: '1' });
  assert.equal(result.exitCode, 2);
  assert.equal(result.disappearances[0].reason, 'removed-by-run');
  assert.equal(JSON.stringify({ records: api.records, result }).includes(testToken), false);
});

test('reuses environment credentials with gh precedence without reading or changing shared authentication', () => {
  for (const environment of [
    { GH_TOKEN: testToken },
    { GITHUB_TOKEN: testToken },
    { GH_TOKEN: testToken, GITHUB_TOKEN: 'lower-priority-credential' },
    { GH_TOKEN: '', GITHUB_TOKEN: testToken },
  ]) {
    const original = { ...environment };
    const api = fixture({ environment, switchAccountBeforeMutation: true });
    assert.equal(api.run().exitCode, 0);
    assert.equal(api.authCalls.length, 0);
    assert.deepEqual(api.mutationAccounts, ['operator']);
    assert.equal(
      api.apiContexts.every(context => context.env.GH_TOKEN === testToken),
      true,
    );
    assert.equal(
      api.apiContexts.every(context => context.env.GITHUB_TOKEN === undefined),
      true,
    );
    assert.deepEqual(environment, original);
  }
});

test('rejects unavailable credentials or a mismatched credential before reading or mutating a PR', () => {
  for (const setup of [
    { tokenError: `credential resolution failed: ${testToken}` },
    { tokenValue: ' \n' },
    { tokenValue: 'wrong-account-credential' },
    { environment: { GH_TOKEN: 'wrong-account-credential' } },
    { environment: { GITHUB_TOKEN: 'wrong-account-credential' } },
  ]) {
    const api = fixture(setup);
    assert.throws(
      () => api.run(),
      error => {
        assert.match(error.message, /credentials|does not match/);
        assert.equal(error.message.includes(testToken), false);
        return true;
      },
    );
    assert.equal(api.calls.length, 0);
    assert.equal(api.records.length, 0);
    assert.deepEqual(api.mutationAccounts, []);
  }
});

test('redacts credentials from transport and GraphQL failures without losing preservation checks', () => {
  for (const setup of [
    { mutationError: `Request failed with ${testToken}` },
    { graphqlError: `Request failed with ${testToken}` },
  ]) {
    const api = fixture(setup);
    const result = api.run();
    assert.equal(result.exitCode, 1);
    assert.equal(result.requestError, 'Request failed with [REDACTED]');
    assert.equal(JSON.stringify({ records: api.records, result }).includes(testToken), false);
    assert.deepEqual(api.records[1].after, result.after);
  }
});

test('records and re-reads all request pages, including bots, mannequins and enterprise teams', () => {
  const before = [
    ...Array.from({ length: 101 }, (_, index) => user(`reviewer-${index}`)),
    team('queue'),
    { __typename: 'Bot', id: 'bot:1', login: 'robot' },
    { __typename: 'Mannequin', id: 'mannequin:1', login: 'imported' },
    { __typename: 'EnterpriseTeam', id: 'enterprise-team:1', combinedSlug: 'enterprise/reviewers' },
  ];
  const api = fixture({ before });
  const result = api.run();
  assert.equal(result.exitCode, 0);
  assert.equal(result.before.length, before.length);
  assert.equal(result.after.length, before.length + 1);
  assert.equal(result.before.at(-1).name, 'enterprise/reviewers');
  assert.equal(api.calls.filter(call => call.query.includes('reviewRequests(')).length, 4);
});

test('confirms both user and team removals by the run, matching node IDs and actor case-insensitively', () => {
  for (const missing of [existing, queue]) {
    const result = fixture({
      after: [added],
      events: [removal(missing, { actor: { login: 'Operator' } })],
    }).run();
    assert.equal(result.status, 'stopped');
    assert.equal(result.exitCode, 2);
    assert.equal(result.disappearances.find(item => item.id === missing.id).reason, 'removed-by-run');
    assert.equal(result.pr, 'org/repo#42');
  }
});

test('submitted reviews, including dismissed reviews and team reviews, take precedence over own removal events', () => {
  const result = fixture({
    after: [added],
    events: [removal(existing), removal(queue)],
    reviews: [review(existing), review(user('member'), [queue])],
  }).run();
  assert.equal(result.exitCode, 0);
  assert.deepEqual(
    result.disappearances.map(item => item.reason),
    ['submitted-review', 'submitted-review'],
  );
  assert.equal(result.disappearances[0].reviews[0].author.id, existing.id);
  assert.equal(result.disappearances[1].reviews[0].onBehalfOf.nodes[0].id, queue.id);
});

test('pending reviews and unrelated team member reviews do not excuse a confirmed team removal', () => {
  const result = fixture({
    after: [existing, added],
    events: [removal(queue)],
    reviews: [review(user('member')), review(user('member'), [queue], null)],
  }).run();
  assert.equal(result.exitCode, 2);
  assert.equal(result.disappearances[0].reason, 'removed-by-run');
});

test('reports removals by others, unknown actors and unattributed disappearances without stopping', () => {
  for (const [event, reason] of [
    [removal(existing, { actor: { login: 'someone-else' } }), 'removed-by-other'],
    [removal(existing, { actor: null }), 'removed-by-other'],
    [null, 'unattributed'],
  ]) {
    const result = fixture({ after: [queue, added], events: event ? [event] : [] }).run();
    assert.equal(result.exitCode, 0);
    assert.equal(result.disappearances[0].reason, reason);
  }
});

test('does not confuse users with teams or teams from different organizations with the same name', () => {
  const result = fixture({
    before: [user('queue'), queue, team('queue', 'other')],
    after: [added],
    events: [removal(queue, { actor: { login: 'someone-else' } })],
    reviews: [review(user('queue'))],
  }).run();
  assert.equal(result.exitCode, 0);
  assert.deepEqual(
    result.disappearances.map(item => item.reason),
    ['submitted-review', 'removed-by-other', 'unattributed'],
  );
});

test('ignores historical removals, including events in the same second recorded before the addition', () => {
  const result = fixture({
    after: [queue, added],
    priorEvents: [removal(existing)],
    events: [removal(existing, { id: 'older', createdAt: '2026-12-03T13:59:59Z' })],
  }).run();
  assert.equal(result.exitCode, 0);
  assert.equal(result.disappearances[0].reason, 'unattributed');
});

test('confirms user and team removals with the runner clock ahead of or behind GitHub', context => {
  context.mock.timers.enable({ apis: ['Date'], now: Date.parse(timestamp) });
  for (const skew of [-5000, 5000]) {
    context.mock.timers.setTime(Date.parse(timestamp) + skew);
    for (const missing of [existing, queue]) {
      const api = fixture({
        after: [added],
        events: [removal(missing)],
        headerNewline: skew < 0 ? '\n' : '\r\n',
      });
      const result = api.run();
      assert.equal(result.requestedAt, '2026-12-03T14:00:00.000Z');
      assert.equal(api.records[0].requestedAt, result.requestedAt);
      assert.equal(result.exitCode, 2);
      assert.equal(result.disappearances.find(item => item.id === missing.id).reason, 'removed-by-run');
    }
  }
});

test('uses the final baseline page server time, not an earlier read or the mutation response', () => {
  const priorEvents = Array.from({ length: 101 }, (_, index) =>
    removal(user(`other-${index}`), { id: `prior:${index}` }),
  );
  const result = fixture({
    priorEvents,
    after: [queue, added],
    serverDate: (field, cursor, attempted) =>
      attempted
        ? 'Thu, 03 Dec 2026 14:00:10 GMT'
        : field === 'timelineItems' && cursor
        ? 'Thu, 03 Dec 2026 14:00:00 GMT'
        : 'Thu, 03 Dec 2026 13:59:50 GMT',
    events: [removal(existing)],
  }).run();
  assert.equal(result.requestedAt, '2026-12-03T14:00:00.000Z');
  assert.equal(result.exitCode, 2);
  assert.equal(result.disappearances[0].reason, 'removed-by-run');
});

test('stops before mutation if the final pre-request server Date is missing or invalid', () => {
  for (const date of [undefined, 'not-a-date']) {
    const api = fixture({ serverDate: field => (field === 'timelineItems' ? date : 'Thu, 03 Dec 2026 14:00:00 GMT') });
    assert.throws(() => api.run(), /Missing or invalid GitHub server Date/);
    assert.deepEqual(api.mutationAccounts, []);
  }
});

test('paginates submitted reviews and removal events before attributing a disappearance', () => {
  const irrelevantEvents = Array.from({ length: 100 }, (_, index) =>
    removal(user(`other-${index}`), { id: `event:${index}` }),
  );
  const irrelevantReviews = Array.from({ length: 100 }, (_, index) => review(user(`other-${index}`)));
  const result = fixture({
    after: [added],
    priorEvents: irrelevantEvents,
    events: [removal(queue), removal(existing)],
    reviews: [...irrelevantReviews, review(existing)],
  }).run();
  assert.equal(result.exitCode, 2);
  assert.deepEqual(
    result.disappearances.map(item => item.reason),
    ['submitted-review', 'removed-by-run'],
  );
});

test('checks preservation after rejected mutations, including transport errors and GraphQL errors', () => {
  for (const error of [{ mutationError: 'HTTP 422: not a collaborator' }, { graphqlError: 'Forbidden' }]) {
    const api = fixture({ ...error, after: [existing, queue] });
    const result = api.run();
    assert.equal(result.exitCode, 1);
    assert.equal(result.status, 'failed');
    assert.match(result.requestError, /422|Forbidden/);
    assert.equal(api.calls.filter(call => call.query.includes('reviewRequests(')).length, 2);

    const removed = fixture({ ...error, after: [queue], events: [removal(existing)] }).run();
    assert.equal(removed.exitCode, 2);
    assert.equal(removed.disappearances[0].reason, 'removed-by-run');
  }
});

test('does not report a successful addition when the requested login is absent afterward', () => {
  const result = fixture({ after: [existing, queue] }).run();
  assert.equal(result.exitCode, 1);
  assert.match(result.requestError, /not pending/);
});

test('stops without mutating on invalid inputs, wrong identity or unreadable pre-request evidence', () => {
  for (const overrides of [{ number: 0 }, { repo: 'invalid' }, { login: '' }, { account: '' }]) {
    const api = fixture();
    assert.throws(() => api.run(overrides), /Expected an approved/);
    assert.equal(api.calls.length, 0);
  }
  for (const setup of [{ account: 'wrong' }, { failRead: field => field === 'timelineItems' }]) {
    const api = fixture(setup);
    assert.throws(() => api.run(), /does not match|Cannot read/);
    assert.equal(api.calls.filter(call => /^\s*mutation\b/.test(call.query)).length, 0);
  }
});

test('stops separately on incomplete post-request verification without retrying or restoring', () => {
  const setups = [
    { failRead: (field, attempted) => attempted && field === 'reviewRequests' },
    { after: [added], failRead: field => field === 'reviews' },
    { after: [added], failRead: (field, attempted) => attempted && field === 'timelineItems' },
    {
      after: [added],
      reviews: [{ ...review(existing), onBehalfOf: { nodes: [], pageInfo: { hasNextPage: true } } }],
    },
  ];
  for (const setup of setups) {
    const api = fixture(setup);
    assert.throws(() => api.run(), /Cannot read|Incomplete review team evidence/);
    assert.equal(api.calls.filter(call => /^\s*mutation\b/.test(call.query)).length, 1);
    if (setup.after) {
      assert.deepEqual(
        api.records[1].after.map(reviewer => reviewer.id),
        setup.after.map(reviewer => reviewer.id),
      );
      assert.equal(api.records[1].pr, 'org/repo#42');
    } else {
      assert.equal(api.records.length, 1);
    }
  }
});

test('Step 6 stops the entire multi-repository loop on code 2 but continues on informational or failed additions', () => {
  const skill = readFileSync(new URL('../SKILL.md', import.meta.url), 'utf8');
  const step = skill.split('## Step 6 -')[1].split('## Step 7 -')[0];
  const snippet = step.match(/```bash\n([\s\S]*?)```/)[1];
  const stopped = fixture({ after: [queue, added], events: [removal(existing)] }).run();
  const informational = fixture({ after: [queue, added] }).run();
  const failed = fixture({ after: [existing, queue], mutationError: 'HTTP 422' }).run();
  for (const result of [stopped, informational, failed]) {
    const run = spawnSync(
      'bash',
      [
        '-c',
        `node() { printf '%s\\n' "$REPO#$PR"; return "$RESULT"; }
         for REPO in org/repo org/another; do
           for PR in 42 43; do
             ${snippet}
           done
         done`,
      ],
      { encoding: 'utf8', env: { ...process.env, RESULT: String(result.exitCode) } },
    );
    assert.equal(run.status, result.exitCode === 2 ? 2 : 0);
    assert.deepEqual(
      run.stdout.trim().split('\n'),
      result.exitCode === 2 ? ['org/repo#42'] : ['org/repo#42', 'org/repo#43', 'org/another#42', 'org/another#43'],
    );
  }
});

test('CLI reports invalid usage as a run-stopping failure', () => {
  const command = new URL('./request-review.mjs', import.meta.url).pathname;
  const result = spawnSync(process.execPath, [command, '--unknown'], { encoding: 'utf8' });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Stop the entire run:.*Unknown option/);
});
