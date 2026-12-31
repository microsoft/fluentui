// @ts-check

const { readFileSync } = require('node:fs');

module.exports = main;

/**
 *
 * @param {Pick<import('../../scripts/triage-bot/src/types.ts').GithubScriptsParams,'github'|'context'> & {filePath:string; requireSameRepo?:boolean}} options
 * @returns {Promise<number>}
 */
async function main(options) {
  const { filePath, github, context, requireSameRepo = false } = options;
  const prNumber = validatePrNumber(filePath);

  await validatePrIdentity({ prNumber, github, context, requireSameRepo });

  return prNumber;
}

/**
 *
 * @param {string} filePath
 * @returns {number}
 */
function validatePrNumber(filePath) {
  const content = readFileSync(filePath, 'utf-8').trim();

  if (!/^[1-9][0-9]*$/.test(content)) {
    throw new Error('The ID in pr.txt is not a valid PR number.');
  }

  const prNumber = Number(content);

  if (!Number.isSafeInteger(prNumber)) {
    throw new Error('The ID in pr.txt is not a valid PR number.');
  }

  console.info('✅ PR ID valid');
  return prNumber;
}

/**
 * Validates that the PR number from the artifact matches the workflow run that produced it.
 * This prevents a malicious PR from injecting a different PR number in the artifact.
 *
 * NOTE: This function is designed to run exclusively within `workflow_run` triggered workflows.
 * It uses `context.payload.workflow_run.repository` (not `context.repo`) because in a `workflow_run`
 * context we need to reference the repository that originated the triggering workflow run.
 *
 * @param {{prNumber: number; requireSameRepo?: boolean} & Pick<import('../../scripts/triage-bot/src/types.ts').GithubScriptsParams,'github'|'context'>} options
 */
async function validatePrIdentity({ prNumber, github, context, requireSameRepo = false }) {
  const owner = context.payload.workflow_run.repository.owner.login;
  const repo = context.payload.workflow_run.repository.name;
  const expectedSha = context.payload.workflow_run.head_sha;

  const { data: pr } = await github.rest.pulls.get({
    owner,
    repo,
    pull_number: prNumber,
  });

  if (pr.head.sha !== expectedSha) {
    throw new Error(
      `❌ PR #${prNumber} head SHA (${pr.head.sha}) does not match workflow run head SHA (${expectedSha}).`,
    );
  }

  const expectedRepo = `${owner}/${repo}`;
  if (pr.base?.repo?.full_name !== expectedRepo) {
    throw new Error(
      `❌ PR #${prNumber} base repository (${pr.base?.repo?.full_name}) does not match trusted repository (${expectedRepo}).`,
    );
  }

  if (requireSameRepo && pr.head?.repo?.full_name !== expectedRepo) {
    throw new Error(
      `❌ PR #${prNumber} head repository (${pr.head?.repo?.full_name}) does not match trusted repository (${expectedRepo}).`,
    );
  }

  console.info('✅ PR identity verified against workflow run');
}
