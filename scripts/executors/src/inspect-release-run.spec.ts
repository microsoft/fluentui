import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';

import { downloadReleaseLog, inspectReleaseRun, parsePipelineUrl } from './inspect-release-run';

jest.mock('node:child_process', () => ({ ...jest.requireActual('node:child_process'), execFileSync: jest.fn() }));
jest.mock('node:fs', () => ({ ...jest.requireActual('node:fs'), mkdtempSync: jest.fn() }));

const versionResponse = jest.fn(() => '');
const extensionResponse = jest.fn(() => '');
const runResponse = jest.fn(() => '{"sourceVersion":"abc","sourceBranch":"refs/heads/master","pipelineId":42}');
const pipelineResponse = jest.fn(() => '"release.yml"');
const timelineResponse = jest.fn(() => '{"records":[]}');
const logResponse = jest.fn(() => '');
const exec = jest.mocked(execFileSync).mockImplementation(((_file, args?: string[]) => {
  const throwError = () => {
    throw new Error(`Unexpected Azure CLI command: ${args?.join(' ')}`);
  };
  switch (args?.[0]) {
    case '--version':
      return versionResponse();
    case 'extension':
      return extensionResponse();
    case 'pipelines':
      return args[1] === 'runs' ? runResponse() : args[1] === 'show' ? pipelineResponse() : throwError();
    case 'devops':
      return args.includes('timeline') ? timelineResponse() : args.includes('logs') ? logResponse() : throwError();
  }
  throwError();
}) as typeof execFileSync);

const logDirectory = path.join(tmpdir(), 'release-logs');
jest.mocked(mkdtempSync).mockReturnValue(logDirectory);

const url = 'https://dev.azure.com/example/My%20Project/_build/results?buildId=123';

describe('release run inspection', () => {
  it('parses a build URL and preserves an encoded project name', () => {
    expect(parsePipelineUrl(url)).toEqual({
      organization: 'https://dev.azure.com/example',
      project: 'My Project',
      buildId: '123',
    });
  });

  it.each([
    'https://other.example/example/project/_build/results?buildId=123',
    'https://dev.azure.com/example/project/_build/results?buildId=1&buildId=2',
    'https://dev.azure.com/example/project/_build/results?buildId=invalid',
  ])('rejects invalid build URL %s', invalidUrl => {
    expect(() => parsePipelineUrl(invalidUrl)).toThrow();
    expect(exec).not.toHaveBeenCalled();
  });

  it('retrieves run metadata, the YAML path and the current timeline', () => {
    const run = { sourceVersion: 'abc', sourceBranch: 'refs/heads/master', pipelineId: 42 };
    const timeline = { records: [{ name: 'Unrelated step', log: { id: 8 } }] };
    runResponse.mockReturnValueOnce(JSON.stringify(run));
    timelineResponse.mockReturnValueOnce(JSON.stringify(timeline));

    expect(inspectReleaseRun(url)).toEqual({
      run,
      pipelineYaml: 'release.yml',
      steps: { packPackages: null, esrpPublish: null, gitPush: null },
      failures: [],
      logs: {},
      logDirectory: undefined,
    });
    expect(exec).toHaveBeenLastCalledWith(
      'az',
      expect.arrayContaining(['timeline', 'project=My Project', 'buildId=123']),
      { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 },
    );
  });

  it.each(['packPackages', 'esrpPublish', 'gitPush'] as const)('recognizes the %s step by refName', refName => {
    const record = { refName, identifier: null, name: 'Custom display name' };
    timelineResponse.mockReturnValueOnce(JSON.stringify({ records: [record] }));

    expect(inspectReleaseRun(url).steps[refName]).toEqual(record);
  });

  it('does not identify release steps by display name or identifier', () => {
    timelineResponse.mockReturnValueOnce(
      JSON.stringify({
        records: [
          { name: 'Pack packages', identifier: 'build_pack.packPackages' },
          { name: 'Publish npm packages using ESRP Release API', identifier: 'npmPublish.esrpPublish' },
          { name: 'Push package updates', identifier: 'gitPush' },
        ],
      }),
    );

    expect(inspectReleaseRun(url).steps).toEqual({ packPackages: null, esrpPublish: null, gitPush: null });
  });

  it('collects release steps, failures and logs only from the current timeline', () => {
    const previousId = '12345678-1234-1234-1234-123456789abc';
    const publish = {
      id: 'publish',
      refName: 'esrpPublish',
      name: 'Publish npm packages using ESRP Release API',
      result: 'failed',
      log: { id: 8 },
      previousAttempts: [{ timelineId: previousId, recordId: 'old-publish' }],
    };
    const failedSetup = { id: 'setup', name: 'Setup', result: 'failed', log: { id: 5 } };
    const skippedPush = { id: 'push', refName: 'gitPush', name: 'Push package updates', result: 'skipped' };
    timelineResponse.mockReturnValueOnce(
      JSON.stringify({ id: 'current', records: [publish, failedSetup, skippedPush] }),
    );

    const result = inspectReleaseRun(url);

    expect(result.steps.esrpPublish).toEqual(publish);
    expect(result.steps.gitPush).toEqual(skippedPush);
    expect(result.failures).toContainEqual(failedSetup);
    expect(result.logs).toEqual({
      '8': path.join(logDirectory, '8.log'),
      '5': path.join(logDirectory, '5.log'),
    });
    expect(mkdtempSync).toHaveBeenCalled();
    expect(exec.mock.calls.filter(([, args]) => args?.includes('timeline'))).toHaveLength(1);
  });

  it('rejects ambiguous release step records', () => {
    timelineResponse.mockReturnValueOnce(JSON.stringify({ records: [{ refName: 'gitPush' }, { refName: 'gitPush' }] }));
    expect(() => inspectReleaseRun(url)).toThrow('Timeline contains multiple records for gitPush');
  });

  it('fails and reports the temporary directory when a log download fails', () => {
    const error = jest.spyOn(console, 'error').mockImplementation();
    timelineResponse.mockReturnValueOnce(
      JSON.stringify({ records: [{ refName: 'gitPush', result: 'failed', log: { id: 8 } }] }),
    );
    logResponse.mockImplementationOnce(() => {
      throw new Error('log download failed');
    });

    expect(() => inspectReleaseRun(url)).toThrow('log download failed');
    expect(error).toHaveBeenCalledWith(expect.stringContaining(logDirectory));
    error.mockRestore();
  });

  it('fails when run metadata is incomplete', () => {
    runResponse.mockReturnValueOnce('{"pipelineId":42}');
    expect(() => inspectReleaseRun(url)).toThrow('Run metadata is missing');
  });

  it('reports how to install the Azure CLI when it is missing', () => {
    versionResponse.mockImplementationOnce(() => {
      throw Object.assign(new Error('not found'), { code: 'ENOENT' });
    });
    expect(() => inspectReleaseRun(url)).toThrow('Azure CLI not found. Install it:');
  });

  it('preserves extension verification failures and provides installation guidance', () => {
    const error = jest.spyOn(console, 'error').mockImplementation();
    extensionResponse.mockImplementationOnce(() => {
      throw new Error('extension check failed');
    });
    expect(() => inspectReleaseRun(url)).toThrow('extension check failed');
    expect(error).toHaveBeenCalledWith(expect.stringContaining('Could not verify the Azure DevOps extension'));
    error.mockRestore();
  });

  it('fails when the timeline has no records', () => {
    timelineResponse.mockReturnValueOnce('{}');
    expect(() => inspectReleaseRun(url)).toThrow('Timeline response is missing valid records');
  });

  it('propagates Azure CLI failures instead of reporting a successful inspection', () => {
    const error = jest.spyOn(console, 'error').mockImplementation();
    runResponse.mockImplementationOnce(() => {
      throw new Error('Azure CLI failed');
    });
    expect(() => inspectReleaseRun(url)).toThrow('Azure CLI failed');
    expect(error).toHaveBeenCalledWith(expect.stringContaining('authentication is missing or expired'));
    error.mockRestore();
  });

  it('downloads a selected log to the requested file', () => {
    downloadReleaseLog(url, '8', '/logs/8.log');
    expect(exec).toHaveBeenCalledWith(
      'az',
      expect.arrayContaining(['logs', 'project=My Project', 'buildId=123', 'logId=8', '--out-file', '/logs/8.log']),
      { stdio: ['ignore', 'pipe', 'pipe'] },
    );
  });

  it('rejects an invalid log ID before calling Azure', () => {
    expect(() => downloadReleaseLog(url, '../8', '/logs/8.log')).toThrow('numeric log ID');
    expect(exec).not.toHaveBeenCalled();
  });
});
