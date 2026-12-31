// @ts-check

const { readFileSync } = require('node:fs');

module.exports = main;

/**
 *
 * @param {Pick<import('../../scripts/triage-bot/src/types.ts').GithubScriptsParams,'github'|'context'> & {filePath:string}} options
 * @returns {Promise<number>}
 */
async function main(options) {
  const { filePath, github, context } = options;
  const prNumber = validatePrNumber(filePath);

  await validatePrIdentity({ prNumber, github, context });

  return prNumber;
}

/**
 *
 * @param {string} filePath
 * @returns {number}
 */
function validatePrNumber(filePath) {
  const content = readFileSync(filePath, 'utf-8').trim();
  const prNumber = Number(content);

  if (!/^[1-9][0-9]*$/.test(content) || !Number.isSafeInteger(prNumber)) {
    throw new Error('The ID in pr.txt is not a valid PR number.');
  }

  console.info('✅ PR ID valid');
  return prNumber;
}

/**
 * Validates that the PR number from the artifact matches the workflow run that produced it.
 * The destination comes from the consumer context; fork heads are matched to the run's source,
 * not required to belong to the destination repository.
 *
 * @param {{prNumber: number} & Pick<import('../../scripts/triage-bot/src/types.ts').GithubScriptsParams,'github'|'context'>} options
 */
async function validatePrIdentity({ prNumber, github, context }) {
  const { owner, repo } = context.repo;
  const expectedRepository = `${owner}/${repo}`;
  const workflowRun = context.payload.workflow_run;

  if (context.eventName !== 'workflow_run' || workflowRun?.event !== 'pull_request') {
    throw new Error('PR identity validation requires a pull_request workflow_run event.');
  }

  if (workflowRun.repository?.full_name !== expectedRepository) {
    throw new Error('Workflow run repository does not match the consumer repository.');
  }

  const expectedSha = workflowRun.head_sha;
  const expectedHeadRepository = workflowRun.head_repository?.full_name;
  const expectedHeadBranch = workflowRun.head_branch;

  if (
    typeof expectedSha !== 'string' ||
    expectedSha.length === 0 ||
    typeof expectedHeadRepository !== 'string' ||
    expectedHeadRepository.length === 0 ||
    typeof expectedHeadBranch !== 'string' ||
    expectedHeadBranch.length === 0
  ) {
    throw new Error('Workflow run is missing head repository, branch, or SHA metadata.');
  }

  /** @type {{ number: number }[] | null | undefined} */
  const associatedPrs = workflowRun.pull_requests;

  if (associatedPrs !== null && !Array.isArray(associatedPrs)) {
    throw new Error('Workflow run PR association metadata is missing or invalid.');
  }

  // GitHub may omit PR associations for fork runs; source identity is still checked below.
  if (associatedPrs?.length && !associatedPrs.some(pr => pr.number === prNumber)) {
    throw new Error(`PR #${prNumber} is not associated with the workflow run.`);
  }

  const { data: pr } = await github.rest.pulls.get({
    owner,
    repo,
    pull_number: prNumber,
  });

  if (pr.base.repo.full_name !== expectedRepository) {
    throw new Error(`PR #${prNumber} base repository does not match the consumer repository.`);
  }

  if (pr.head.repo?.full_name !== expectedHeadRepository) {
    throw new Error(`PR #${prNumber} head repository does not match the workflow run.`);
  }

  if (pr.head.ref !== expectedHeadBranch) {
    throw new Error(`PR #${prNumber} head branch does not match the workflow run.`);
  }

  if (pr.head.sha !== expectedSha) {
    throw new Error(
      `❌ PR #${prNumber} head SHA (${pr.head.sha}) does not match workflow run head SHA (${expectedSha}).`,
    );
  }

  console.info('✅ PR identity verified against workflow run');
}
