import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const reviewerFields = `__typename ... on Node { id }
  ... on User { login } ... on Bot { login } ... on Mannequin { login }
  ... on Team { slug organization { login } }
  ... on EnterpriseTeam { combinedSlug }`;
const removalFields = `id createdAt actor { login } requestedReviewer { ${reviewerFields} }`;

function runGh(args, input, env) {
  return execFileSync('gh', args, {
    input,
    encoding: 'utf8',
    stdio: 'pipe',
    maxBuffer: 20 * 1024 * 1024,
    env,
  });
}

// This is a single approved addition, not an approval or eligibility check.
export function requestReview(
  { repo, number, login, account },
  { gh = runGh, environment = process.env, record = value => process.stdout.write(`${JSON.stringify(value)}\n`) } = {},
) {
  if (
    !/^[\w.-]+\/[\w.-]+$/.test(repo ?? '') ||
    !Number.isSafeInteger(number) ||
    number < 1 ||
    !/^[\w-]+$/.test(login ?? '') ||
    !/^[\w-]+$/.test(account ?? '')
  ) {
    throw new Error('Expected an approved repo, positive PR number, reviewer login and pinned account');
  }
  const [owner, name] = repo.split('/');
  const pr = `${repo}#${number}`;
  const env = { ...environment, GH_HOST: 'github.com', GH_PAGER: 'cat', NO_COLOR: '1', GH_PROMPT_DISABLED: '1' };
  delete env.GH_DEBUG;
  delete env.DEBUG;
  let token = env.GH_TOKEN || env.GITHUB_TOKEN;
  if (!token) {
    try {
      token = gh(['auth', 'token', '--hostname', 'github.com'], undefined, env).trim();
    } catch {
      throw new Error('Cannot resolve GitHub credentials for the active account');
    }
  }
  if (!token) {
    throw new Error('No GitHub credentials for the active account');
  }
  // Freeze authentication in this process, not in gh's shared account configuration.
  env.GH_TOKEN = token;
  delete env.GITHUB_TOKEN;
  const redact = message => message.replaceAll(token, '[REDACTED]');
  const api = (args, input) => {
    try {
      return gh(['api', '--hostname', 'github.com', ...args], input, env);
    } catch (error) {
      throw new Error(redact(error.message));
    }
  };
  const authenticatedAccount = JSON.parse(api(['user'])).login;
  if (authenticatedAccount.toLowerCase() !== account.toLowerCase()) {
    throw new Error(`Authenticated gh account ${authenticatedAccount} does not match --account ${account}`);
  }
  let serverTime;
  const graphql = (query, variables, checkAccount = true) => {
    let output = api(
      ['graphql', '--input', '-', ...(checkAccount ? ['--include'] : [])],
      JSON.stringify({ query, variables }),
    );
    if (checkAccount) {
      const separator = /\r?\n\r?\n/.exec(output);
      const headers = separator ? output.slice(0, separator.index) : '';
      const date = /^date:\s*([^\r\n]+)/im.exec(headers)?.[1];
      if (!date || !Number.isFinite(Date.parse(date))) {
        throw new Error(`Missing or invalid GitHub server Date for ${pr}; stop the entire run`);
      }
      serverTime = new Date(date).toISOString();
      output = output.slice(separator.index + separator[0].length);
    }
    const response = JSON.parse(output);
    if (response.errors?.length) {
      throw new Error(redact(response.errors.map(error => error.message).join('; ')));
    }
    if (checkAccount && response.data.viewer.login.toLowerCase() !== account.toLowerCase()) {
      throw new Error(`Active gh account ${response.data.viewer.login} does not match --account ${account}`);
    }
    return response.data;
  };
  let pullRequestId;
  const readConnection = (field, selection, arguments_ = '') => {
    const nodes = [];
    let endCursor = null;
    do {
      const data = graphql(
        `query($owner: String!, $name: String!, $number: Int!, $endCursor: String) {
          viewer { login }
          repository(owner: $owner, name: $name) {
            pullRequest(number: $number) {
              id
              ${field}(first: 100, after: $endCursor ${arguments_}) {
                nodes { ${selection} }
                pageInfo { hasNextPage endCursor }
              }
            }
          }
        }`,
        { owner, name, number, endCursor },
      );
      const pullRequest = data.repository?.pullRequest;
      if (!pullRequest) {
        throw new Error(`Cannot read ${pr}`);
      }
      pullRequestId = pullRequest.id;
      const connection = pullRequest[field];
      nodes.push(...connection.nodes);
      if (!connection.pageInfo.hasNextPage) {
        break;
      }
      if (!connection.pageInfo.endCursor || connection.pageInfo.endCursor === endCursor) {
        throw new Error(`Incomplete ${field} pagination for ${pr}`);
      }
      endCursor = connection.pageInfo.endCursor;
    } while (endCursor);
    return nodes;
  };
  const readRequests = () =>
    readConnection('reviewRequests', `requestedReviewer { ${reviewerFields} }`).map(({ requestedReviewer }) => {
      if (!requestedReviewer?.id) {
        throw new Error(`Cannot identify every requested reviewer on ${pr}`);
      }
      const { __typename: type, id, login: user, slug, organization, combinedSlug } = requestedReviewer;
      const displayName = type === 'Team' ? `${organization.login}/${slug}` : combinedSlug ?? user;
      if (!displayName) {
        throw new Error(`Unsupported requested reviewer ${type} on ${pr}`);
      }
      return { type, id, name: displayName };
    });
  const readRemovals = () =>
    readConnection(
      'timelineItems',
      `... on ReviewRequestRemovedEvent { ${removalFields} }`,
      ', itemTypes: [REVIEW_REQUEST_REMOVED_EVENT]',
    );

  const before = readRequests();
  // Exclude older events even when GitHub's second-precision timestamps tie.
  const priorRemovals = new Set(readRemovals().map(event => event.id));
  // Use GitHub's clock at the final pre-mutation read, not the runner's clock.
  const requestedAt = serverTime;
  record({ pr, login, account, requestedAt, before, priorRemovalIds: [...priorRemovals] });
  let requestError;
  try {
    graphql(
      `
        mutation ($input: RequestReviewsByLoginInput!) {
          requestReviewsByLogin(input: $input) {
            clientMutationId
          }
        }
      `,
      { input: { pullRequestId, userLogins: [login], union: true } },
      false,
    );
  } catch (error) {
    requestError = error.message;
  }

  // Verify even a rejected mutation: an error does not prove that nothing changed.
  const after = readRequests();
  record({ pr, login, account, requestedAt, after });
  const missing = before.filter(reviewer => !after.some(current => current.id === reviewer.id));
  const disappearances = [];
  if (missing.length) {
    const reviews = readConnection(
      'reviews',
      'id submittedAt author { ... on Node { id } } onBehalfOf(first: 100) { nodes { id } pageInfo { hasNextPage } }',
    );
    if (reviews.some(review => review.onBehalfOf.pageInfo.hasNextPage)) {
      throw new Error(`Incomplete review team evidence for ${pr}; stop the entire run`);
    }
    const submitted = reviews.filter(review => review.submittedAt);
    const removals = readRemovals().filter(
      event => !priorRemovals.has(event.id) && Date.parse(event.createdAt) >= Date.parse(requestedAt),
    );
    for (const reviewer of missing) {
      const events = removals.filter(event => event.requestedReviewer?.id === reviewer.id);
      const ownRemoval = events.find(event => event.actor?.login.toLowerCase() === account.toLowerCase());
      const submittedReviews = submitted.filter(
        review => review.author?.id === reviewer.id || review.onBehalfOf.nodes.some(team => team.id === reviewer.id),
      );
      const reason = submittedReviews.length
        ? 'submitted-review'
        : ownRemoval
        ? 'removed-by-run'
        : events.length
        ? 'removed-by-other'
        : 'unattributed';
      disappearances.push({ ...reviewer, reason, events, reviews: submittedReviews });
    }
  }
  const stop = disappearances.some(reviewer => reviewer.reason === 'removed-by-run');
  const pending = after.some(
    reviewer => reviewer.type === 'User' && reviewer.name.toLowerCase() === login.toLowerCase(),
  );
  const status = stop ? 'stopped' : requestError || !pending ? 'failed' : 'assigned';
  return {
    pr,
    login,
    account,
    requestedAt,
    before,
    after,
    disappearances,
    status,
    requestError: requestError ?? (!pending ? 'Requested reviewer is not pending after the addition' : undefined),
    exitCode: stop ? 2 : status === 'failed' ? 1 : 0,
  };
}

export function main(args = process.argv.slice(2)) {
  try {
    const { values } = parseArgs({
      args,
      options: {
        repo: { type: 'string' },
        number: { type: 'string' },
        login: { type: 'string' },
        account: { type: 'string' },
      },
      strict: true,
    });
    const result = requestReview({ ...values, number: Number(values.number) });
    process.stdout.write(`${JSON.stringify(result)}\n`);
    return result.exitCode;
  } catch (error) {
    process.stderr.write(`Stop the entire run: ${error.message}\n`);
    return 2;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
