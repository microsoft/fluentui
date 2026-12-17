//
// Retrieve Azure DevOps run metadata, timeline and logs for release recovery.
//
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';

import yargs from 'yargs';

const releaseStepNames = ['packPackages', 'esrpPublish', 'gitPush'] as const;
type ReleaseStepName = (typeof releaseStepNames)[number];

/** Parse an Azure DevOps build URL and throw if invalid. */
export function parsePipelineUrl(pipelineUrl: string) {
  const url = new URL(pipelineUrl);
  const match = /^\/([^/]+)\/([^/]+)\/_build\/results\/?$/.exec(url.pathname);
  const buildIds = url.searchParams.getAll('buildId');
  if (url.host !== 'dev.azure.com' || !match || buildIds.length !== 1 || !/^[\d]+$/.test(buildIds[0])) {
    throw new Error('Expected an Azure DevOps build results URL with a numeric buildId');
  }
  return {
    organization: `https://dev.azure.com/${match[1]}`,
    project: decodeURIComponent(match[2]),
    buildId: buildIds[0],
  };
}

/** Run the Azure CLI and return its JSON response. */
function azJson(args: string[]): unknown {
  let output: string;
  try {
    output = execFileSync('az', [...args, '--output', 'json'], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  } catch (error) {
    reportAzureFailure(error);
  }
  return JSON.parse(output);
}

/** Check whether a JSON value is an object. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Verify the Azure CLI and its DevOps extension are installed. */
function verifyAzureCli() {
  try {
    execFileSync('az', ['--version'], { stdio: 'pipe' });
  } catch (error) {
    if (isRecord(error) && error.code === 'ENOENT') {
      throw new Error('Azure CLI not found. Install it: https://learn.microsoft.com/en-us/cli/azure/install-azure-cli');
    }
    throw error;
  }

  try {
    execFileSync('az', ['extension', 'show', '--name', 'azure-devops'], { stdio: 'pipe' });
  } catch (error) {
    console.error(
      'Could not verify the Azure DevOps extension. If it is not installed, see ' +
        'https://learn.microsoft.com/en-us/azure/devops/cli/get-started',
    );
    throw error;
  }
}

/** Preserve Azure CLI failures while providing authentication guidance. */
function reportAzureFailure(error: unknown): never {
  console.error('If Azure DevOps authentication is missing or expired, authenticate the `az` CLI and retry.');
  throw error;
}

type BuildLocation = ReturnType<typeof parsePipelineUrl>;

/** Retrieve a build timeline, including the records needed to investigate release steps. */
function getTimeline({ organization, project, buildId }: BuildLocation) {
  const timeline = azJson([
    'devops',
    'invoke',
    '--org',
    organization,
    '--area',
    'build',
    '--resource',
    'timeline',
    '--route-parameters',
    `project=${project}`,
    `buildId=${buildId}`,
    '--api-version',
    '7.1',
  ]);
  if (!isRecord(timeline) || !Array.isArray(timeline.records) || !timeline.records.every(isRecord)) {
    throw new Error('Timeline response is missing valid records');
  }
  return timeline.records;
}

/** Download one build log to a new file without printing its contents. */
function getBuildLog({ organization, project, buildId }: BuildLocation, logId: string, outFile: string) {
  try {
    execFileSync(
      'az',
      [
        'devops',
        'invoke',
        '--org',
        organization,
        '--area',
        'build',
        '--resource',
        'logs',
        '--route-parameters',
        `project=${project}`,
        `buildId=${buildId}`,
        `logId=${logId}`,
        '--api-version',
        '7.1',
        '--accept-media-type',
        'text/plain',
        '--out-file',
        outFile,
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    );
  } catch (error) {
    reportAzureFailure(error);
  }
}

/**
 * Collect release steps, failed records and relevant logs from the current timeline.
 */
export function inspectReleaseRun(pipelineUrl: string) {
  const location = parsePipelineUrl(pipelineUrl);
  const { organization, project, buildId } = location;

  verifyAzureCli();
  const run = azJson([
    'pipelines',
    'runs',
    'show',
    '--org',
    organization,
    '--project',
    project,
    '--id',
    buildId,
    '--query',
    '{sourceVersion:sourceVersion,sourceBranch:sourceBranch,repository:repository.url,pipelineId:definition.id}',
  ]);
  if (
    !isRecord(run) ||
    typeof run.sourceVersion !== 'string' ||
    !run.sourceVersion ||
    typeof run.sourceBranch !== 'string' ||
    !run.sourceBranch ||
    (typeof run.pipelineId !== 'number' && typeof run.pipelineId !== 'string') ||
    !run.pipelineId
  ) {
    throw new Error('Run metadata is missing sourceVersion, sourceBranch or pipelineId');
  }
  const pipelineYaml = azJson([
    'pipelines',
    'show',
    '--org',
    organization,
    '--project',
    project,
    '--id',
    String(run.pipelineId),
    '--query',
    'process.yamlFilename',
  ]);
  if (typeof pipelineYaml !== 'string' || !pipelineYaml.trim()) {
    throw new Error('Pipeline metadata is missing its YAML path');
  }
  const steps: Record<ReleaseStepName, Record<string, unknown> | null> = {
    packPackages: null,
    esrpPublish: null,
    gitPush: null,
  };
  const failures: Array<Record<string, unknown>> = [];
  const logIds = new Set<string>();
  for (const record of getTimeline(location)) {
    const step = releaseStepNames.find(name => name === record.refName);
    const failed = record.result === 'failed';
    if (!step && !failed) {
      continue;
    }
    if (step) {
      if (steps[step]) {
        throw new Error(`Timeline contains multiple records for ${step}`);
      }
      steps[step] = record;
    }
    if (failed) {
      failures.push(record);
    }
    if (isRecord(record.log) && record.log.id !== undefined) {
      const logId = String(record.log.id);
      if (!/^[1-9]\d*$/.test(logId)) {
        throw new Error('Timeline contains an invalid log ID');
      }
      logIds.add(logId);
    }
  }

  const logs: Record<string, string> = {};
  const logDirectory = logIds.size ? mkdtempSync(path.join(tmpdir(), 'release-recovery-logs-')) : undefined;
  if (logDirectory) {
    try {
      for (const logId of logIds) {
        const outFile = path.join(logDirectory, `${logId}.log`);
        getBuildLog(location, logId, outFile);
        logs[logId] = outFile;
      }
    } catch (error) {
      console.error(`Remove the temporary log directory after reviewing any downloaded logs: ${logDirectory}`);
      throw error;
    }
  }
  return { run, pipelineYaml, steps, failures, logs, logDirectory };
}

/**
 * Download a selected build log without printing its potentially sensitive contents.
 */
export function downloadReleaseLog(pipelineUrl: string, logId: string, outFile: string) {
  const location = parsePipelineUrl(pipelineUrl);
  if (!/^[1-9]\d*$/.test(logId) || !outFile) {
    throw new Error('A numeric log ID and output file are required');
  }
  verifyAzureCli();
  getBuildLog(location, logId, outFile);
}

if (require.main === module) {
  yargs
    .option('log-id', { type: 'string', describe: 'Build log ID to download' })
    .option('out-file', { type: 'string', describe: 'New file for the downloaded log' })
    .implies('log-id', 'out-file')
    .implies('out-file', 'log-id')
    .command(
      '$0 <pipeline-url>',
      'Inspect an Azure DevOps release run',
      builder =>
        builder.positional('pipeline-url', {
          type: 'string',
          describe: 'Azure DevOps build results URL',
          demandOption: true,
        }),
      argv => {
        try {
          if (argv['log-id'] !== undefined && argv['out-file'] !== undefined) {
            downloadReleaseLog(argv['pipeline-url'], argv['log-id'], argv['out-file']);
          } else {
            console.log(JSON.stringify(inspectReleaseRun(argv['pipeline-url']), null, 2));
          }
        } catch (error) {
          console.error('Failed to inspect release run:', error);
          process.exitCode = 1;
        }
      },
    )
    .strict().argv;
}
