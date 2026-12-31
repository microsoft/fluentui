import { execFileSync, spawnSync } from 'child_process';

import { getAllPackageInfo } from '@fluentui/scripts-monorepo';
import type { BeachballConfig } from 'beachball';

import { type CheckReleaseSyncOptions, checkReleaseSync } from './check-release-sync';

jest.mock('child_process', () => ({
  ...jest.requireActual('child_process'),
  execFileSync: jest.fn(),
  spawnSync: jest.fn(),
}));
jest.mock('@fluentui/scripts-monorepo', () => ({
  ...jest.requireActual('@fluentui/scripts-monorepo'),
  getAllPackageInfo: jest.fn(),
}));
jest.mock('@fluentui/scripts-beachball/src/release-vNext.config', () => ({}));

describe('checkReleaseSync', () => {
  const name = '@fluentui/global-context';
  const packagePath = 'packages/react-components/global-context';
  const options: CheckReleaseSyncOptions = {
    ref: 'HEAD',
    config: require.resolve('@fluentui/scripts-beachball/src/release-vNext.config'),
    remote: 'origin',
    json: true,
    concurrency: 1,
    checkTags: false,
  };
  let localVersion: string;
  let beachballTag: string | undefined;
  let distTags: Record<string, unknown>;
  let statusCode: number;
  let releaseConfig: BeachballConfig;
  let refPackageJson: { version: string; beachball?: BeachballConfig };
  let log: jest.SpyInstance;
  let warn: jest.SpyInstance;
  const git = jest.mocked(execFileSync);
  const gitShow = jest.mocked(spawnSync);

  beforeEach(() => {
    localVersion = '9.0.0-beta.106';
    beachballTag = 'beta';
    distTags = { latest: localVersion, beta: localVersion };
    statusCode = 200;
    releaseConfig = require('@fluentui/scripts-beachball/src/release-vNext.config');
    Object.assign(releaseConfig, {
      scope: [packagePath],
      tag: undefined,
      defaultNpmTag: undefined,
    });
    log = jest.spyOn(console, 'log').mockImplementation();
    warn = jest.spyOn(console, 'warn').mockImplementation();
    git.mockReset().mockReturnValue('head-sha\n');
    refPackageJson = { version: localVersion };
    gitShow.mockReset().mockImplementation(() => ({
      pid: 0,
      output: [],
      stdout: JSON.stringify(refPackageJson),
      stderr: '',
      status: 0,
      signal: null,
    }));

    jest.mocked(getAllPackageInfo).mockImplementation(() => ({
      [name]: {
        packagePath,
        packageJson: { name, version: localVersion, main: 'index.js', beachball: { tag: beachballTag } },
        projectConfig: { root: packagePath },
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

  it.each([
    { source: 'repository tag', config: { tag: 'next' } },
    { source: 'repository default tag', config: { defaultNpmTag: 'next' } },
  ])('uses the $source when the package has no tag', async ({ config }) => {
    beachballTag = undefined;
    Object.assign(releaseConfig, config);
    distTags.next = '9.0.0-beta.107';

    await checkReleaseSync(options);

    expect(JSON.parse(log.mock.calls[0][0]).npmAhead).toEqual([
      expect.objectContaining({ name, npmVersion: '9.0.0-beta.107' }),
    ]);
  });

  it.each([
    { reason: 'outside the configured scope', packagePath: 'packages/react/other', inScope: false, extra: {} },
    { reason: 'private', packagePath: 'packages/react-components/other', inScope: true, extra: { private: true } },
  ])('does not check a package that is $reason', async ({ packagePath: otherPath, inScope, extra }) => {
    const packages = getAllPackageInfo();
    releaseConfig.scope = inScope ? [packagePath, otherPath] : [packagePath];
    jest.mocked(getAllPackageInfo).mockReturnValue({
      ...packages,
      '@fluentui/other': {
        ...packages[name],
        packagePath: otherPath,
        packageJson: { ...packages[name].packageJson, name: '@fluentui/other', ...extra },
      },
    });

    await checkReleaseSync(options);

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(JSON.parse(log.mock.calls[0][0]).totals.checked).toBe(1);
  });

  it('normalizes scope paths before comparing with workspace paths', async () => {
    releaseConfig.scope = [packagePath.replace(/\//g, '\\')];

    await checkReleaseSync(options);

    expect(JSON.parse(log.mock.calls[0][0]).totals.checked).toBe(1);
  });

  it('uses working-tree versions without warning when a ref resolves to HEAD', async () => {
    await checkReleaseSync({ ...options, ref: 'origin/master' });

    expect(JSON.parse(log.mock.calls[0][0]).totals.inSync).toBe(1);
    expect(git).toHaveBeenCalledTimes(2);
    expect(warn).not.toHaveBeenCalled();
  });

  it.each([
    { source: 'package tag', beachball: { tag: 'next' }, defaultNpmTag: 'latest' },
    { source: 'package default tag', beachball: { defaultNpmTag: 'next' }, defaultNpmTag: 'latest' },
    { source: 'repository fallback', beachball: undefined, defaultNpmTag: 'next' },
  ])('resolves the $source using package settings from the selected ref', async ({ beachball, defaultNpmTag }) => {
    const refVersion = '9.0.0-beta.105';
    releaseConfig.defaultNpmTag = defaultNpmTag;
    distTags.next = '9.0.0-beta.107';
    git.mockReturnValueOnce('ref-sha\n').mockReturnValueOnce('head-sha\n');
    refPackageJson = { version: refVersion, beachball };

    await checkReleaseSync({ ...options, ref: 'origin/master' });

    expect(JSON.parse(log.mock.calls[0][0])).toEqual(
      expect.objectContaining({
        ref: 'origin/master',
        npmAhead: [expect.objectContaining({ name, localVersion: refVersion, npmVersion: distTags.next })],
      }),
    );
    expect(gitShow).toHaveBeenLastCalledWith(
      'git',
      ['show', `ref-sha:${packagePath}/package.json`],
      expect.objectContaining({ cwd: expect.any(String) }),
    );
  });

  it('warns even when package versions are unchanged at a ref that differs from HEAD', async () => {
    git.mockReturnValueOnce('ref-sha\n').mockReturnValueOnce('head-sha\n');

    await checkReleaseSync({ ...options, ref: 'origin/master' });

    expect(JSON.parse(log.mock.calls[0][0]).totals.inSync).toBe(1);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('[WARN] --ref "origin/master" (ref-sha) differs from HEAD'),
    );
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('assuming the repository Beachball config is unchanged from the working tree'),
    );
  });

  it('warns and skips a package missing at the selected ref while checking the remaining packages', async () => {
    const packages = getAllPackageInfo();
    const otherPath = 'packages/react-components/other';
    releaseConfig.scope = [packagePath, otherPath];
    jest.mocked(getAllPackageInfo).mockReturnValue({
      ...packages,
      '@fluentui/other': {
        ...packages[name],
        packagePath: otherPath,
        packageJson: { ...packages[name].packageJson, name: '@fluentui/other' },
      },
    });
    git.mockReturnValueOnce('ref-sha\n').mockReturnValueOnce('head-sha\n');
    gitShow.mockReturnValueOnce({
      pid: 0,
      output: [],
      stdout: '',
      stderr: 'package.json does not exist at ref-sha',
      status: 128,
      signal: null,
    });

    await checkReleaseSync({ ...options, ref: 'origin/master' });

    expect(warn).toHaveBeenCalledWith(
      `[WARN] Skipping ${name}: could not read ${packagePath}/package.json at origin/master: ` +
        'package.json does not exist at ref-sha',
    );
    expect(JSON.parse(log.mock.calls[0][0]).totals).toEqual(
      expect.objectContaining({ checked: 1, inSync: 1, errored: 0 }),
    );
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith('https://registry.npmjs.org/@fluentui%2Fother', expect.any(Object));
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

  it('rejects an empty release scope instead of reporting a clean result', async () => {
    releaseConfig.scope = [];

    await expect(checkReleaseSync(options)).rejects.toThrow('No publishable packages matched');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('reports a package as unpublished when the registry returns 404', async () => {
    statusCode = 404;

    await checkReleaseSync(options);

    expect(JSON.parse(log.mock.calls[0][0])).toEqual(
      expect.objectContaining({ totals: expect.objectContaining({ unpublished: 1, errored: 0 }) }),
    );
  });

  it('reports a missing beta dist-tag as unpublished even when latest exists', async () => {
    distTags = { latest: localVersion };

    await checkReleaseSync(options);

    expect(JSON.parse(log.mock.calls[0][0])).toEqual(
      expect.objectContaining({ totals: expect.objectContaining({ inSync: 0, unpublished: 1, errored: 0 }) }),
    );
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('reports malformed dist-tag metadata as an error rather than unpublished', async () => {
    jest.mocked(fetch).mockImplementation(async () => new Response(JSON.stringify({ name }), { status: 200 }));

    await checkReleaseSync(options);

    expect(JSON.parse(log.mock.calls[0][0])).toEqual(
      expect.objectContaining({
        totals: expect.objectContaining({ unpublished: 0, errored: 1 }),
        errored: [expect.objectContaining({ name, error: 'registry returned a malformed response' })],
      }),
    );
  });

  it.each([null, 123, '', 'invalid'])('reports invalid beta version %s as an error', async version => {
    distTags.beta = version;

    await checkReleaseSync(options);

    expect(JSON.parse(log.mock.calls[0][0])).toEqual(
      expect.objectContaining({
        totals: expect.objectContaining({ inSync: 0, unpublished: 0, errored: 1 }),
        errored: [expect.objectContaining({ name, status: 'error', error: expect.any(String) })],
      }),
    );
  });

  it.each(['npm-ahead', 'repo-ahead', 'unpublished'])('reports %s diagnostics', async status => {
    distTags.beta = status === 'npm-ahead' ? '9.0.0-beta.107' : '9.0.0-beta.105';
    statusCode = status === 'unpublished' ? 404 : 200;

    await checkReleaseSync({ ...options, json: false });

    const output = log.mock.calls.map(([message]) => String(message)).join('\n');
    expect(output).toContain(
      status === 'npm-ahead'
        ? 'Published to npm but NOT reflected in the repo (version desync):'
        : 'No version desync detected - the repo and npm are in sync.',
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
