import { spawnSync } from 'child_process';

import { getAllPackageInfo } from '@fluentui/scripts-monorepo';

import { type CheckReleaseSyncOptions, checkReleaseSync } from './check-release-sync';

jest.mock('@fluentui/scripts-monorepo', () => ({
  ...jest.requireActual('@fluentui/scripts-monorepo'),
  getAllPackageInfo: jest.fn(),
}));
jest.mock('child_process', () => ({
  ...jest.requireActual('child_process'),
  spawnSync: jest.fn(),
}));

describe('checkReleaseSync', () => {
  const name = '@fluentui/global-context';
  const options: CheckReleaseSyncOptions = { remote: 'origin', json: true, concurrency: 1, checkTags: false };
  let localVersion: string;
  let beachballTag: string | undefined;
  let distTags: Record<string, unknown>;
  let statusCode: number;
  let log: jest.SpyInstance;

  beforeEach(() => {
    localVersion = '9.0.0-beta.106';
    beachballTag = 'beta';
    distTags = { latest: localVersion, beta: localVersion };
    statusCode = 200;
    log = jest.spyOn(console, 'log').mockImplementation();

    jest.mocked(getAllPackageInfo).mockImplementation(() => ({
      [name]: {
        packagePath: 'packages/react-components/global-context',
        packageJson: { name, version: localVersion, main: 'index.js', beachball: { tag: beachballTag } },
        projectConfig: { root: 'packages/react-components/global-context' },
      },
    }));

    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => new Response(JSON.stringify({ 'dist-tags': distTags }), { status: statusCode }));
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it.each(['9.0.0', '9.0.0-beta.106'])('defaults to latest when %s has no configured tag', async version => {
    localVersion = version;
    beachballTag = undefined;
    distTags = { latest: '9.0.1', beta: '10.0.0-beta.1' };

    await checkReleaseSync(options);

    expect(JSON.parse(log.mock.calls[0][0])).toEqual(
      expect.objectContaining({
        npmAhead: [expect.objectContaining({ name, localVersion, npmVersion: '9.0.1', status: 'npm-ahead' })],
      }),
    );
  });

  it.each(['9.0.0', '9.0.0-beta.106'])('uses the configured tag rather than inferring it from %s', async version => {
    localVersion = version;
    beachballTag = 'next';
    distTags = { latest: localVersion, beta: localVersion, next: '9.0.1' };

    await checkReleaseSync(options);

    expect(JSON.parse(log.mock.calls[0][0])).toEqual(
      expect.objectContaining({
        npmAhead: [expect.objectContaining({ name, localVersion, npmVersion: '9.0.1', status: 'npm-ahead' })],
      }),
    );
  });

  it('ignores other channels when the official prerelease channel matches the repo', async () => {
    distTags = {
      latest: '9.0.0',
      beta: localVersion,
      nightly: '0.0.0-nightly-20261214',
      experimental: '99.0.0-experimental.feature.1',
    };

    await checkReleaseSync(options);

    expect(JSON.parse(log.mock.calls[0][0])).toEqual(
      expect.objectContaining({
        totals: expect.objectContaining({ inSync: 1, npmAhead: 0, errored: 0 }),
      }),
    );
  });

  it('detects an advanced beta channel even when latest still matches the repo', async () => {
    distTags.beta = '9.0.0-beta.107';

    await checkReleaseSync(options);

    expect(JSON.parse(log.mock.calls[0][0])).toEqual(
      expect.objectContaining({
        npmAhead: [expect.objectContaining({ name, localVersion, npmVersion: '9.0.0-beta.107', status: 'npm-ahead' })],
      }),
    );
  });

  it.each(['latest', 'next'])('selects %s from --ref instead of the working-tree configuration', async distTag => {
    localVersion = '9.0.0';
    const refVersion = '9.0.0-beta.106';
    distTags = { latest: '9.0.0-beta.107', beta: localVersion, next: '9.0.0-beta.107' };
    jest.mocked(spawnSync).mockReturnValue({
      pid: 0,
      output: [],
      stdout: JSON.stringify({
        version: refVersion,
        beachball: distTag === 'latest' ? undefined : { tag: distTag },
      }),
      stderr: '',
      status: 0,
      signal: null,
    });

    await checkReleaseSync({ ...options, ref: 'upstream/master' });

    expect(JSON.parse(log.mock.calls[0][0])).toEqual(
      expect.objectContaining({
        npmAhead: [
          expect.objectContaining({
            name,
            localVersion: refVersion,
            npmVersion: '9.0.0-beta.107',
            status: 'npm-ahead',
          }),
        ],
      }),
    );
  });

  it('reports a package as unpublished only when the registry returns 404', async () => {
    statusCode = 404;

    await checkReleaseSync(options);

    expect(JSON.parse(log.mock.calls[0][0])).toEqual(
      expect.objectContaining({ totals: expect.objectContaining({ unpublished: 1, errored: 0 }) }),
    );
  });

  it.each([undefined, 123, 'invalid'])('reports missing or invalid beta version %s as an error', async version => {
    distTags.beta = version;

    await checkReleaseSync(options);

    expect(JSON.parse(log.mock.calls[0][0])).toEqual(
      expect.objectContaining({
        totals: expect.objectContaining({ inSync: 0, unpublished: 0, errored: 1 }),
        errored: [expect.objectContaining({ name, status: 'error', error: expect.any(String) })],
      }),
    );
  });

  it.each([
    {
      failure: 'network failure',
      error: new Error('connection reset'),
      reason: 'registry request failed: connection reset',
    },
    { failure: 'timeout', error: new DOMException('timed out', 'TimeoutError'), reason: 'registry request timed out' },
  ])('reports a $failure as an error', async ({ error, reason }) => {
    jest.mocked(fetch).mockRejectedValue(error);

    await checkReleaseSync(options);

    expect(JSON.parse(log.mock.calls[0][0])).toEqual(
      expect.objectContaining({
        totals: expect.objectContaining({ inSync: 0, unpublished: 0, errored: 1 }),
        errored: [expect.objectContaining({ name, status: 'error', error: reason })],
      }),
    );
    expect(fetch).toHaveBeenCalledTimes(3);
  });
});
