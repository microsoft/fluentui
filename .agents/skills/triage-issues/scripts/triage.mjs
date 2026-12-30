import { execFileSync } from 'node:child_process';
import { closeSync, openSync, readFileSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const repo = 'microsoft/fluentui';
export const triageLabel = 'Needs: Triage :mag:';
const loginPattern = /^[a-z\d](?:[a-z\d-]*[a-z\d])?$/i;
const classifications = ['bug', 'feature', 'question', 'a11y', 'needs-repro', 'duplicate', 'not-an-issue'];
const productLabels = new Set([
  'Fluent UI react-components (v9)',
  'Fluent UI react (v8)',
  'Fluent UI WC (v3)',
  'web-components',
  'Fluent UI vNext',
  'Package: charting',
]);
const authorityFailure = message => /\b(?:401|403)\b|bad credentials|resource not accessible/i.test(message);
export const automationMarker = '<!-- triage-issues:automated -->';
const automationFooter = `\n\n---\n${automationMarker}\n<sub>Automated SHIELD triage by the Fluent UI \`triage-issues\` skill. A maintainer reviews any open follow-ups.</sub>`;
// Later runs use the marker to recognize earlier helper triage; drafts never need to include it.
export const publishedComment = draft =>
  draft.replace(/\r\n/g, '\n').trimEnd().endsWith(automationFooter) ? draft : `${draft.trimEnd()}${automationFooter}`;
// Activity by the acting account that marks an issue as handled, and passive events that are not new input.
const handlingEvents = new Set(['labeled', 'unlabeled', 'assigned', 'unassigned']);
const passiveEvents = new Set(['mentioned', 'subscribed', 'unsubscribed']);
const trustedAssociations = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);
const isBot = user => user?.type === 'Bot' || (typeof user?.login === 'string' && user.login.endsWith('[bot]'));

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function parseOptions(args, invocation = false) {
  const parsed = parseArgs({
    args,
    allowPositionals: !invocation,
    tokens: true,
    options: {
      repo: { type: 'string' },
      account: { type: 'string' },
      task: { type: 'string' },
      apply: { type: 'boolean' },
      ...(invocation ? {} : { plan: { type: 'string' }, approved: { type: 'boolean' } }),
    },
  });
  const seen = new Set();
  for (const token of parsed.tokens.filter(token => token.kind === 'option')) {
    assert(!seen.has(token.name), `Conflicting or repeated --${token.name}`);
    seen.add(token.name);
  }
  if (parsed.values.task !== undefined) {
    assert(/^[1-9]\d*$/.test(parsed.values.task), '--task must be a positive issue number');
    parsed.values.task = Number(parsed.values.task);
  }
  return parsed;
}

function checkOptions(options) {
  assert(options.repo === repo, `Only explicit --repo ${repo} is supported`);
  assert(loginPattern.test(options.account ?? ''), 'An explicit --account LOGIN is required');
  assert(
    options.task === undefined || (Number.isSafeInteger(options.task) && options.task > 0),
    '--task must be a positive issue number',
  );
  assert(!(options.apply && options.approved), 'Choose unattended --apply or interactive --approved, not both');
  assert(!options.apply || options.task !== undefined, 'Unattended --apply requires --task');
  assert(!options.approved || options.task === undefined, 'Task-issue runs require --apply, not --approved');
}

export function taskInvocation(body, task) {
  assert(typeof body === 'string', 'Task issue body is missing');
  const matches = [...body.matchAll(/\/triage-issues(?=[\s`]|$)([^\r\n`]*)/g)];
  assert(matches.length === 1, 'Task issue must contain exactly one /triage-issues invocation');
  let options;
  try {
    options = parseOptions(matches[0][1].trim().split(/\s+/).filter(Boolean), true).values;
    checkOptions(options);
  } catch (error) {
    throw new Error(`Task issue invocation: ${error.message}`);
  }
  assert(options.apply === true, 'Task issue invocation requires --apply');
  assert(options.task === task, 'Task issue invocation --task must match the host-provided task issue');
  return options;
}

function runGh(args, input, env) {
  return execFileSync('gh', args, {
    input,
    env,
    encoding: 'utf8',
    stdio: 'pipe',
    timeout: 30_000,
    maxBuffer: 20 * 1024 * 1024,
  });
}

// Keep one credential for the entire snapshot/apply process, including failure readback.
export function connect(options, { gh = runGh, environment = process.env } = {}) {
  options = Object.freeze({ ...options });
  checkOptions(options);
  const env = { ...environment, GH_HOST: 'github.com', GH_PROMPT_DISABLED: '1', GH_PAGER: 'cat' };
  delete env.GH_DEBUG;
  delete env.DEBUG;
  let token = env.GH_TOKEN || env.GITHUB_TOKEN;
  if (!token) {
    try {
      token = gh(['auth', 'token', '--hostname', 'github.com'], undefined, env).trim();
    } catch {
      throw new Error('Cannot resolve GitHub credentials; no writes attempted');
    }
  }
  assert(token, 'No GitHub credentials; no writes attempted');
  env.GH_TOKEN = token;
  delete env.GITHUB_TOKEN;
  const api = (path, method = 'GET', body) => {
    try {
      const output = gh(
        ['api', '--hostname', 'github.com', '--method', method, path, ...(body ? ['--input', '-'] : [])],
        body ? JSON.stringify(body) : undefined,
        env,
      );
      const result = output.trim() ? JSON.parse(output) : null;
      assert(!result?.errors, 'GitHub returned GraphQL errors');
      return result;
    } catch (error) {
      throw new Error(error.message.replaceAll(token, '[REDACTED]'));
    }
  };
  const verify = (context = options) => {
    checkOptions(context);
    assert(
      context.repo === options.repo && same(context.account, options.account) && context.task === options.task,
      'Authorization repository, account or requesting task does not match the pinned connection',
    );
    const user = api('user');
    assert(
      user.type === 'User' && user.login?.toLowerCase() === options.account.toLowerCase(),
      `Wrong acting account: the credential belongs to ${
        typeof user.login === 'string' ? user.login : 'an unknown account'
      }, not --account ${options.account}; provide that account's credential`,
    );
    const repository = api(`repos/${repo}`);
    assert(repository.full_name === repo, 'Wrong repository returned by GitHub');
    assert(
      repository.permissions?.triage || repository.permissions?.push,
      'Acting account needs triage or write access',
    );
    if (context.apply) {
      const task = api('graphql', 'POST', {
        query: `query($number: Int!) {
          repository(owner: "microsoft", name: "fluentui") {
            issueOrPullRequest(number: $number) {
              __typename
              ... on Issue {
                number state body lastEditedAt
                repository { nameWithOwner }
                author { login }
                editor { login }
                assignees(first: 100) { nodes { login } pageInfo { hasNextPage } }
                labels(first: 100) { nodes { name } pageInfo { hasNextPage } }
              }
            }
          }
        }`,
        variables: { number: options.task },
      })?.data?.repository?.issueOrPullRequest;
      assert(task, 'Requesting task issue not found in microsoft/fluentui');
      assert(task.__typename === 'Issue', 'Requesting task must be an issue, not a pull request');
      assert(
        task.repository?.nameWithOwner === repo && task.number === options.task,
        'Requesting task repository or number does not match',
      );
      assert(task.state === 'OPEN', 'Requesting task issue must be open');
      assert(
        typeof task.author?.login === 'string' && same(task.author.login, options.account),
        'Task issue author must match --account',
      );
      assert(
        task.assignees?.pageInfo?.hasNextPage === false && Array.isArray(task.assignees.nodes),
        'Task issue assignees could not be fully verified',
      );
      assert(
        task.assignees.nodes.some(user => typeof user.login === 'string' && same(user.login, options.account)),
        'Task issue must be assigned to --account',
      );
      assert(
        task.lastEditedAt === null ||
          (Number.isFinite(Date.parse(task.lastEditedAt)) &&
            typeof task.editor?.login === 'string' &&
            same(task.editor.login, options.account)),
        'Task issue last body editor must match --account',
      );
      assert(
        task.labels?.pageInfo?.hasNextPage === false && Array.isArray(task.labels.nodes),
        'Task issue labels could not be fully verified',
      );
      assert(
        !task.labels.nodes.some(label => label.name === 'needs-human-review'),
        'Task issue has a needs-human-review hold',
      );
      const invocation = taskInvocation(task.body, options.task);
      assert(
        same(invocation.account, options.account),
        'Task issue invocation --account does not match pinned account',
      );
    }
  };
  verify();
  const pages = path => {
    const values = [];
    for (let page = 1; page <= 100; page++) {
      const items = api(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
      assert(Array.isArray(items), `Invalid paginated response: ${path}`);
      values.push(...items);
      if (items.length < 100) {
        return values;
      }
    }
    throw new Error(`Pagination exceeded 100 pages: ${path}; result is incomplete`);
  };
  return { api, pages, verify };
}

function issueState(issue) {
  assert(
    Number.isSafeInteger(issue?.number) &&
      issue.number > 0 &&
      typeof issue.title === 'string' &&
      (typeof issue.body === 'string' || issue.body === null) &&
      ['open', 'closed'].includes(issue.state) &&
      Number.isFinite(Date.parse(issue.created_at)) &&
      Array.isArray(issue.labels) &&
      issue.labels.every(label => typeof label.name === 'string') &&
      Array.isArray(issue.assignees) &&
      issue.assignees.every(user => typeof user.login === 'string'),
    'Invalid issue response; queue/readback is not verified',
  );
  return {
    number: issue.number,
    title: issue.title,
    body: issue.body,
    state: issue.state,
    created_at: issue.created_at,
    labels: issue.labels.map(label => label.name),
    assignees: issue.assignees.map(user => user.login),
  };
}

function excluded(issue, task) {
  return (
    issue.number === task ||
    /shield[\s:-]+triage/i.test(issue.title) ||
    issue.labels.some(label => label.toLowerCase() === 'teg-ready' || label.toLowerCase().startsWith('teg:'))
  );
}

function comments(client, number) {
  return client.pages(`repos/${repo}/issues/${number}/comments`).map(comment => {
    assert(
      Number.isSafeInteger(comment.id) && typeof comment.body === 'string' && typeof comment.user?.login === 'string',
      'Invalid comment response',
    );
    return {
      id: comment.id,
      body: comment.body,
      author: comment.user.login,
      created_at: comment.created_at ?? null,
      association: comment.author_association ?? null,
      bot: isBot(comment.user),
    };
  });
}

function eventState(event) {
  assert(Number.isSafeInteger(event.id) && typeof event.event === 'string', 'Invalid issue event response');
  const result = {
    id: event.id,
    event: event.event,
    actor: typeof event.actor?.login === 'string' ? event.actor.login : null,
    created_at: event.created_at ?? null,
    bot: isBot(event.actor),
  };
  if (['labeled', 'unlabeled'].includes(event.event)) {
    assert(typeof event.label?.name === 'string', 'Invalid issue label event');
    result.label = event.label.name;
  } else if (['assigned', 'unassigned'].includes(event.event)) {
    assert(typeof event.assignee?.login === 'string', 'Invalid issue assignee event');
    result.assignee = event.assignee.login;
  }
  return result;
}

function events(client, number) {
  return client.pages(`repos/${repo}/issues/${number}/events`).map(eventState);
}

function historyCompatible(current, original, actions) {
  const baseline = new Set(original.map(event => event.id));
  assert(
    original.every(event => current.some(now => now.id === event.id)),
    'Issue event history is incomplete',
  );
  return current.every(
    event =>
      baseline.has(event.id) ||
      (event.event !== 'reopened' &&
        !actions.some(
          action =>
            (action.kind === 'add_label' && event.event === 'unlabeled' && event.label === action.value) ||
            (action.kind === 'remove_label' && event.event === 'labeled' && event.label === action.value) ||
            (action.kind === 'assign' && event.event === 'unassigned' && same(event.assignee, action.value)),
        )),
  );
}

// True when the helper already triaged the issue and nobody else has acted since, so the issue is waiting on
// a human follow-up rather than on another triage pass. Helper actors are the acting account plus repository
// members whose marked comments show they ran this helper (earlier on-duty accounts). Bot activity is ignored:
// stale-issue policy bots relabel and reply without providing new input.
function waitingOnOthers(issueComments, issueEvents, account) {
  const helpers = new Set([account.toLowerCase()]);
  for (const comment of issueComments) {
    if (comment.body.includes(automationMarker) && trustedAssociations.has(comment.association)) {
      helpers.add(comment.author.toLowerCase());
    }
  }
  let handled = -Infinity;
  let other = -Infinity;
  const note = (time, actor, counts) => {
    if (Number.isFinite(time)) {
      if (!helpers.has(actor.toLowerCase())) {
        other = Math.max(other, time);
      } else if (counts) {
        handled = Math.max(handled, time);
      }
    }
  };
  for (const comment of issueComments) {
    if (!comment.bot) {
      note(Date.parse(comment.created_at), comment.author, comment.body.includes(automationMarker));
    }
  }
  for (const event of issueEvents) {
    if (event.actor && !event.bot && !passiveEvents.has(event.event)) {
      note(Date.parse(event.created_at), event.actor, handlingEvents.has(event.event));
    }
  }
  return handled > -Infinity && other < handled;
}

export function snapshot(client, options) {
  client.verify(options);
  const fresh = [];
  const waiting = [];
  let previous = -Infinity;
  let exhausted = false;
  // REST sorts the entire queue before pagination; do not limit a newest-first search.
  for (let page = 1; page <= 100 && fresh.length < 50 && !exhausted; page++) {
    const items = client.api(
      `repos/${repo}/issues?state=open&labels=${encodeURIComponent(
        triageLabel,
      )}&sort=created&direction=asc&per_page=100&page=${page}`,
    );
    assert(Array.isArray(items), 'Invalid queue response; not an empty queue');
    for (const raw of items) {
      const issue = issueState(raw);
      const created = Date.parse(issue.created_at);
      assert(created >= previous, 'Queue is not oldest first');
      previous = created;
      if (
        fresh.length < 50 &&
        !raw.pull_request &&
        issue.state === 'open' &&
        issue.labels.includes(triageLabel) &&
        !excluded(issue, options.task) &&
        ![...fresh, ...waiting].some(item => item.number === issue.number)
      ) {
        const detail = {
          ...issue,
          comments: comments(client, issue.number),
          events: events(client, issue.number),
          comment_progress: [],
        };
        (waitingOnOthers(detail.comments, detail.events, options.account) ? waiting : fresh).push(detail);
      }
    }
    if (items.length < 100) {
      exhausted = true;
    }
  }
  assert(fresh.length >= 50 || exhausted, 'Queue pagination incomplete');
  // Issues still waiting on a human only fill spare capacity, so they cannot starve newer reports.
  const issues = [...fresh, ...waiting.slice(0, Math.max(0, 50 - fresh.length))].sort(
    (left, right) => Date.parse(left.created_at) - Date.parse(right.created_at),
  );
  const deferred = waiting.filter(item => !issues.includes(item)).map(item => item.number);
  return {
    repo,
    account: options.account,
    task: options.task ?? null,
    fetched_at: new Date().toISOString(),
    issues,
    deferred,
  };
}

const same = (left, right) => left.toLowerCase() === right.toLowerCase();
const equivalent = (left, right) => left.replace(/\r\n/g, '\n').trim() === right.replace(/\r\n/g, '\n').trim();
// A draft may already be present verbatim (human or older run) or with the automation footer.
const matchesDraft = (body, draft) => equivalent(body, draft) || equivalent(body, publishedComment(draft));

function validatePlan(plan, options) {
  assert(
    plan.repo === repo && same(plan.account ?? '', options.account) && plan.task === (options.task ?? null),
    'Plan repository, account or requesting task does not match',
  );
  assert(Array.isArray(plan.issues) && plan.issues.length <= 50, 'Plan exceeds the normal 50-issue limit');
  const numbers = new Set();
  for (const issue of plan.issues) {
    assert(
      !numbers.has(issue.number) && !excluded(issue, options.task) && issue.labels?.includes(triageLabel),
      'Plan contains duplicate or excluded issues',
    );
    numbers.add(issue.number);
    assert(classifications.includes(issue.classification), 'Missing issue classification');
    assert(
      issue.owner_team === undefined ||
        (typeof issue.owner_team === 'string' && /^@[a-z\d-]+\/[a-z\d-]+$/i.test(issue.owner_team)),
      'owner_team must be an @organization/team name, not an assignee',
    );
    assert(
      Array.isArray(issue.needs_human_followup) &&
        issue.needs_human_followup.every(reason => typeof reason === 'string' && reason.trim()),
      'needs_human_followup must be a list of reasons',
    );
    assert(
      issue.triage_blockers === undefined ||
        (Array.isArray(issue.triage_blockers) &&
          issue.triage_blockers.every(reason => typeof reason === 'string' && reason.trim())),
      'triage_blockers must be a list of reasons',
    );
    assert(Array.isArray(issue.actions), 'Missing planned actions');
    assert(
      issue.triage_blockers?.length !== 0 ||
        issue.actions.some(action => action.kind === 'remove_label' && action.value === triageLabel),
      'Completed triage must plan removal of Needs: Triage :mag:',
    );
    assert(Array.isArray(issue.comments), 'Missing original comments');
    assert(
      Array.isArray(issue.comment_progress),
      'Missing saved comment progress; an old plan needs maintainer review before replacement',
    );
    const recordedComments = new Set();
    for (const progress of issue.comment_progress) {
      assert(
        progress.status !== 'verified' || typeof progress.verified_body === 'string',
        'Missing verified comment body; an old plan needs maintainer review before replacement',
      );
      assert(
        typeof progress.body === 'string' &&
          !recordedComments.has(progress.body) &&
          issue.actions.some(action => action.kind === 'comment' && action.value === progress.body) &&
          ['pending', 'verified', 'rejected'].includes(progress.status) &&
          (progress.status === 'verified'
            ? Number.isSafeInteger(progress.id) &&
              progress.id > 0 &&
              matchesDraft(progress.verified_body, progress.body)
            : progress.id === undefined && progress.verified_body === undefined),
        'Invalid saved comment progress',
      );
      recordedComments.add(progress.body);
    }
    assert(
      Array.isArray(issue.events),
      'Missing original issue events; an old plan needs maintainer review before replacement',
    );
    for (const event of issue.events) {
      assert(Number.isSafeInteger(event.id) && typeof event.event === 'string', 'Invalid original issue events');
    }
    assert(
      issue.validation &&
        ['not_selected', 'repros', 'does_not_repro', 'cannot_determine'].includes(issue.validation.result),
      'Missing validation result',
    );
    assert(
      typeof issue.validation.reason === 'string' && issue.validation.reason.trim(),
      'Missing validation evidence',
    );
    for (const action of issue.actions) {
      assert(
        ['add_label', 'remove_label', 'assign', 'comment', 'close', 'convert'].includes(action.kind) &&
          typeof action.evidence === 'string' &&
          action.evidence.trim() &&
          typeof action.independent === 'boolean',
        'Every action needs a supported kind, evidence and independent flag',
      );
      assert(
        action.kind === 'close' || (typeof action.value === 'string' && action.value.trim()),
        'Missing action value',
      );
    }
  }
}

function compatible(current, original, actions, currentComments, account) {
  if (current.title !== original.title || current.body !== original.body || excluded(current, undefined)) {
    return false;
  }
  const unchanged = (now, before, kind, removalKind, equal = (left, right) => left === right) => {
    const additions = actions.filter(action => action.kind === kind).map(action => action.value);
    const removals = actions.filter(action => removalKind && action.kind === removalKind).map(action => action.value);
    return (
      now.every(
        value => before.some(previous => equal(value, previous)) || additions.some(added => equal(value, added)),
      ) &&
      before.every(
        value => now.some(current => equal(value, current)) || removals.some(removed => equal(value, removed)),
      )
    );
  };
  return (
    unchanged(current.labels, original.labels, 'add_label', 'remove_label') &&
    unchanged(current.assignees, original.assignees, 'assign', undefined, same) &&
    original.comments.every(before => currentComments.some(now => now.id === before.id && now.body === before.body)) &&
    currentComments.every(
      now =>
        original.comments.some(before => before.id === now.id && before.body === now.body) ||
        (same(now.author, account) &&
          actions.some(action => action.kind === 'comment' && matchesDraft(now.body, action.value))),
    )
  );
}

function done(action, issue, discussion) {
  switch (action.kind) {
    case 'add_label':
      return issue.labels.includes(action.value);
    case 'remove_label':
      return !issue.labels.includes(action.value);
    case 'assign':
      return issue.assignees.some(login => same(login, action.value));
    case 'comment':
      return discussion.some(comment => matchesDraft(comment.body, action.value));
    case 'close':
      return issue.state === 'closed';
    default:
      return false;
  }
}

function closureReady(actions, issue, discussion) {
  const resolution = actions.find(action => action.kind === 'add_label' && action.value.startsWith('Resolution:'));
  const explanation = actions.find(action => action.kind === 'comment');
  return resolution && done(resolution, issue, discussion) && explanation && done(explanation, issue, discussion);
}

function mutate(client, number, action) {
  const path = `repos/${repo}/issues/${number}`;
  switch (action.kind) {
    case 'add_label':
      return client.api(`${path}/labels`, 'POST', { labels: [action.value] });
    case 'remove_label':
      return client.api(`${path}/labels/${encodeURIComponent(action.value)}`, 'DELETE');
    case 'assign':
      return client.api(`${path}/assignees`, 'POST', { assignees: [action.value] });
    case 'comment':
      return client.api(`${path}/comments`, 'POST', { body: publishedComment(action.value) });
    case 'close':
      return client.api(path, 'PATCH', { state: 'closed', state_reason: 'not_planned' });
    default:
      throw new Error('No supported Discussion conversion API; do not close instead');
  }
}

export function apply(client, options, plan, record = () => {}, savePlan = () => {}) {
  options = Object.freeze({ ...options });
  checkOptions(options);
  assert(options.apply === true || options.approved === true, 'Approval required; no writes attempted');
  validatePlan(plan, options);
  record({ event: 'plan', plan });
  const results = [];
  const summarize = result => ({
    ...result,
    triage_status:
      !result.triage_blockers.length &&
      result.actions.some(
        action =>
          action.kind === 'remove_label' &&
          action.value === triageLabel &&
          ['verified', 'already_applied'].includes(action.status),
      )
        ? 'complete'
        : 'incomplete',
  });
  const finish = (status, reason) => ({
    status,
    ...(reason ? { reason } : {}),
    results: results.map(summarize),
    not_attempted: plan.issues.flatMap(issue => {
      const completed = results.find(result => result.number === issue.number)?.actions ?? [];
      const actions = issue.actions.filter(
        action => !completed.some(entry => entry.kind === action.kind && entry.value === action.value),
      );
      return actions.length ? [{ number: issue.number, actions }] : [];
    }),
  });
  try {
    client.verify(options);
  } catch (error) {
    record({ event: 'blocked', results });
    return finish('blocked', `Authorization no longer verified: ${error.message}`);
  }
  const labels = new Set(
    client.pages(`repos/${repo}/labels`).map(label => {
      assert(typeof label.name === 'string', 'Invalid repository labels');
      return label.name;
    }),
  );
  for (const original of plan.issues) {
    const result = {
      number: original.number,
      ...(original.owner_team ? { owner_team: original.owner_team } : {}),
      actions: [],
      followups: [...original.needs_human_followup],
      // Old plans did not distinguish follow-ups from unfinished triage.
      triage_blockers: [...(original.triage_blockers ?? original.needs_human_followup)],
    };
    const blockTriage = reason => {
      result.triage_blockers.push(reason);
      if (!result.followups.includes(reason)) {
        result.followups.push(reason);
      }
    };
    const closesIssue = original.actions.some(action => action.kind === 'close');
    const progressIntact = (issue, discussion) =>
      result.actions
        .filter(action => ['verified', 'already_applied'].includes(action.status))
        .every(action => done(action, issue, discussion));
    let expectedState;
    const rememberComment = (body, status, comment) => {
      const progress = {
        body,
        status,
        ...(comment === undefined ? {} : { id: comment.id, verified_body: comment.body }),
      };
      const index = original.comment_progress.findIndex(entry => entry.body === body);
      if (index < 0) {
        original.comment_progress.push(progress);
      } else {
        original.comment_progress[index] = progress;
      }
      savePlan(plan);
    };
    const checkComments = discussion => {
      for (const progress of original.comment_progress) {
        if (progress.status === 'rejected') {
          continue;
        }
        const found = discussion.find(comment =>
          progress.status === 'verified'
            ? comment.id === progress.id && comment.body === progress.verified_body
            : matchesDraft(comment.body, progress.body) && same(comment.author, options.account),
        );
        if (!found) {
          return progress.status === 'verified'
            ? `Previously verified comment ${progress.id} disappeared or changed; needs human review`
            : 'Pending comment outcome cannot be established; needs human review before retry';
        }
        if (progress.status === 'pending') {
          rememberComment(progress.body, 'verified', found);
        }
      }
    };
    results.push(result);
    if (
      original.validation.result === 'cannot_determine' ||
      (original.validation.result === 'does_not_repro' && !options.approved)
    ) {
      const reason = `Validation ${original.validation.result}: ${original.validation.reason}`;
      result.followups.push(reason);
      if (original.triage_blockers === undefined || original.validation.result === 'does_not_repro') {
        blockTriage(reason);
      }
    }
    const supported = [];
    for (const action of original.actions) {
      let reason;
      if (action.kind === 'convert') {
        reason = 'Discussion conversion is unavailable through this helper; a maintainer must convert it';
      } else if (action.kind === 'add_label' && action.value === "Resolution: Can't Repro" && !options.approved) {
        reason = "Headless non-reproduction needs a human decision; do not apply Resolution: Can't Repro";
      } else if (
        action.kind === 'add_label' &&
        action.value === 'Needs: Author Feedback' &&
        original.validation.result === 'does_not_repro' &&
        !options.approved
      ) {
        reason = 'Unattended non-reproduction must retain triage; Needs: Author Feedback triggers its removal';
      } else if (
        action.kind === 'add_label' &&
        action.value.startsWith('Resolution:') &&
        !original.actions.some(candidate => candidate.kind === 'close')
      ) {
        reason = 'Resolution labels require a supported closure';
      } else if (['add_label', 'remove_label'].includes(action.kind) && !labels.has(action.value)) {
        reason = `Unknown repository label: ${action.value}`;
      } else if (action.kind === 'assign') {
        if (!loginPattern.test(action.value)) {
          reason = `Not an individual login: ${action.value}`;
        } else {
          try {
            const user = client.api(`users/${action.value}`);
            assert(user.type === 'User' && same(user.login, action.value), 'Not an individual account');
            client.api(`repos/${repo}/assignees/${action.value}`);
          } catch (error) {
            if (authorityFailure(error.message)) {
              record({ event: 'blocked', results });
              return finish(
                'blocked',
                `Assignee verification rejected authentication or permissions: ${error.message}`,
              );
            }
            reason = `Cannot verify assignee ${action.value}: ${error.message}`;
          }
        }
      }
      if (reason) {
        blockTriage(reason);
        result.actions.push({ ...action, status: 'skipped', reason });
      } else {
        supported.push(action);
      }
    }
    if (original.classification === 'question') {
      result.followups.push('Question needs Discussion conversion; do not substitute a closure');
    }
    // Comment and labels must be verified before closing; remove triage only after everything else.
    const rank = action =>
      action.kind === 'remove_label' && action.value === triageLabel
        ? 4
        : action.kind === 'close'
        ? 3
        : action.value?.startsWith('Resolution:')
        ? 2
        : action.kind === 'comment'
        ? 0
        : 1;
    supported.sort((left, right) => rank(left) - rank(right));
    for (const action of supported) {
      const finishing = action.kind === 'close' || action.value?.startsWith('Resolution:');
      const removesTriage = action.kind === 'remove_label' && action.value === triageLabel;
      if (
        (removesTriage && result.triage_blockers.length) ||
        (!removesTriage &&
          (result.followups.length || result.triage_blockers.length) &&
          (!action.independent || finishing))
      ) {
        if (!removesTriage) {
          blockTriage(`Planned ${action.kind} requires an unresolved follow-up`);
        }
        result.actions.push({
          ...action,
          status: 'skipped',
          reason: removesTriage ? 'Triage is incomplete; retain triage' : 'Requires human follow-up',
        });
        continue;
      }
      try {
        client.verify(options);
      } catch (error) {
        record({ event: 'blocked', results });
        return finish('blocked', `Authorization no longer verified: ${error.message}`);
      }
      let before;
      let beforeComments;
      let beforeEvents;
      try {
        before = issueState(client.api(`repos/${repo}/issues/${original.number}`));
        beforeComments = comments(client, original.number);
        beforeEvents = events(client, original.number);
        assert(
          historyCompatible(beforeEvents, original.events, original.actions),
          'Issue was reopened or a planned edit was reversed after the snapshot; needs human review',
        );
      } catch (error) {
        if (authorityFailure(error.message)) {
          record({ event: 'blocked', results });
          return finish('blocked', `Issue read rejected authentication or permissions: ${error.message}`);
        }
        blockTriage(`Pre-write state unavailable: ${error.message}`);
        break;
      }
      let commentConflict;
      try {
        commentConflict = checkComments(beforeComments);
      } catch (error) {
        return finish('blocked', `Cannot persist comment progress: ${error.message}`);
      }
      if (commentConflict) {
        blockTriage(commentConflict);
        break;
      }
      if (
        before.labels.includes('needs-human-review') ||
        !compatible(before, original, original.actions, beforeComments, options.account) ||
        !progressIntact(before, beforeComments) ||
        (expectedState !== undefined
          ? before.state !== expectedState
          : before.state !== original.state &&
            !(before.state === 'closed' && closesIssue && closureReady(original.actions, before, beforeComments)))
      ) {
        blockTriage('Issue changed or has a human-review hold; remaining work skipped');
        break;
      }
      expectedState = before.state;
      if (
        (original.owner_team || original.triage_blockers !== undefined) &&
        action.kind === 'remove_label' &&
        action.value === triageLabel &&
        !(closesIssue && closureReady(original.actions, before, beforeComments)) &&
        !(
          before.assignees.length ||
          (original.owner_team &&
            before.labels.some(
              label => labels.has(label) && (/^Component: \S/.test(label) || productLabels.has(label)),
            ))
        )
      ) {
        const reason =
          'Routing needs an individual assignee or a team with a verified component or product label; retain triage';
        blockTriage(reason);
        result.actions.push({ ...action, status: 'skipped', reason });
        continue;
      }
      if (done(action, before, beforeComments)) {
        if (
          action.kind === 'comment' &&
          !original.comment_progress.some(progress => progress.body === action.value && progress.status === 'verified')
        ) {
          try {
            const found = beforeComments.find(comment => matchesDraft(comment.body, action.value));
            rememberComment(action.value, 'verified', found);
          } catch (error) {
            return finish('blocked', `Cannot persist verified comment progress: ${error.message}`);
          }
        }
        result.actions.push({ ...action, status: 'already_applied' });
        continue;
      }
      if (
        before.state === 'closed' &&
        !(
          action.kind === 'remove_label' &&
          action.value === triageLabel &&
          closesIssue &&
          closureReady(original.actions, before, beforeComments)
        )
      ) {
        result.followups.push('Issue is already closed; remaining changes skipped');
        break;
      }
      if (action.kind === 'close' && !closureReady(original.actions, before, beforeComments)) {
        blockTriage('Closure needs a verified resolution label and explanation');
        continue;
      }
      if (action.kind === 'comment') {
        try {
          rememberComment(action.value, 'pending');
        } catch (error) {
          return finish('blocked', `Cannot persist comment intent; no comment sent: ${error.message}`);
        }
      }
      let error;
      try {
        mutate(client, original.number, action);
      } catch (failure) {
        error = failure.message;
      }
      // A failed command may still have committed on GitHub. Never retry a comment blindly.
      try {
        const after = issueState(client.api(`repos/${repo}/issues/${original.number}`));
        const afterComments = comments(client, original.number);
        const afterEvents = events(client, original.number);
        const verified = done(action, after, afterComments);
        if (action.kind === 'comment') {
          if (verified) {
            const found = afterComments.find(comment => matchesDraft(comment.body, action.value));
            rememberComment(action.value, 'verified', found);
          } else if (error && /\b422\b/.test(error)) {
            rememberComment(action.value, 'rejected');
          }
        }
        const entry = {
          ...action,
          status: verified ? 'verified' : 'failed',
          ...(error ? { error } : {}),
          after,
          comments: afterComments,
          events: afterEvents,
        };
        result.actions.push(entry);
        record({ event: 'action', number: original.number, ...entry });
        if (!verified) {
          blockTriage(`Write not applied: ${action.kind}${error ? `: ${error}` : ''}; no automatic retry`);
        }
        if (error && authorityFailure(error)) {
          record({ event: 'blocked', results });
          return finish('blocked', 'Write rejected authentication or permissions; outcome read back');
        }
        commentConflict = checkComments(afterComments);
        if (commentConflict) {
          blockTriage(commentConflict);
          break;
        }
        if (
          !compatible(after, original, original.actions, afterComments, options.account) ||
          !progressIntact(after, afterComments) ||
          !historyCompatible(afterEvents, original.events, original.actions) ||
          after.state !== (action.kind === 'close' && verified ? 'closed' : expectedState)
        ) {
          blockTriage('Concurrent changes during write; remaining work skipped');
          break;
        }
        expectedState = after.state;
      } catch (failure) {
        result.actions.push({ ...action, status: 'unverified', ...(error ? { error } : {}), reason: failure.message });
        record({ event: 'blocked', results });
        return finish('blocked', 'Write outcome cannot be established; stop all mutations');
      }
    }
    record({ event: 'issue', ...summarize(result) });
  }
  return finish(
    results.some(result => result.followups.length || result.triage_blockers.length) ? 'followup' : 'complete',
  );
}

export function main(
  args = process.argv.slice(2),
  { gh = runGh, environment = process.env, record = value => process.stdout.write(`${JSON.stringify(value)}\n`) } = {},
) {
  const { values, positionals } = parseOptions(args);
  const [command] = positionals;
  assert(
    positionals.length === 1 && ['snapshot', 'authorize', 'apply'].includes(command),
    'Use snapshot, authorize or apply',
  );
  assert(!(values.apply && values.approved), 'Choose unattended --apply or interactive --approved, not both');
  assert(command === 'apply' || (!values.approved && !values.plan), 'Only apply accepts --approved or --plan');
  assert(command !== 'authorize' || values.apply, 'Authorize requires unattended --apply');
  const options = { ...values };
  assert(command !== 'apply' || values.plan, 'Apply requires --plan FILE');
  assert(command !== 'apply' || values.apply || values.approved, 'Approval required; no writes attempted');
  const client = connect(options, { gh, environment });
  let result;
  if (command === 'authorize') {
    result = { status: 'authorized', repo, account: options.account, task: options.task };
  } else if (command === 'snapshot') {
    result = snapshot(client, options);
  } else {
    const path = resolve(values.plan);
    const lockPath = `${path}.lock`;
    const lock = openSync(lockPath, 'wx', 0o600);
    try {
      const savePlan = plan => {
        const temporary = `${path}.${randomUUID()}.tmp`;
        try {
          writeFileSync(temporary, `${JSON.stringify(plan, null, 2)}\n`, { flag: 'wx', mode: 0o600, flush: true });
          renameSync(temporary, path);
        } finally {
          rmSync(temporary, { force: true });
        }
      };
      result = apply(client, options, JSON.parse(readFileSync(path, 'utf8')), record, savePlan);
    } finally {
      closeSync(lock);
      unlinkSync(lockPath);
    }
  }
  record({ event: 'result', ...result });
  if (result.status === 'blocked') {
    process.exitCode = 2;
  } else if (result.status === 'followup') {
    process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 2;
  }
}
