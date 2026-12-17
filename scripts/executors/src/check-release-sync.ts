import { execFileSync, spawnSync } from 'child_process';
import path from 'path';

import { getAllPackageInfo } from '@fluentui/scripts-monorepo';
import { normalizePath, workspaceRoot } from '@nx/devkit';
import type { BeachballConfig } from 'beachball';
import * as semver from 'semver';
import yargs from 'yargs';

/**
 * Read-only diagnosis of drift between a release's packages and the public npm registry.
 *
 * Used by the `release-recovery` skill to work out what a failed release left behind.
 *
 * The failure mode of interest is `npm-ahead`: npm's selected dist-tag is newer than the selected ref's
 * version. This can indicate the "publish succeeded, git push failed" desync, where the package was
 * published but the version bump never reached the target branch. However, an older checkout or a
 * later release can produce the same result. This alone does not establish that recovery is needed.
 * Exact published versions, changelogs and change files must be verified separately.
 *
 * Missing release tags can also be reported via `--check-tags`, but they are informational only.
 * Recovery deliberately does NOT recreate them: a recovery commit is not the commit the release was
 * actually built from, so tags created against it would point at the wrong history. A single v9
 * release also spans ~90 packages, which makes bulk tag creation both noisy and hard to review.
 *
 * Nothing here mutates the repo, the registry, or git.
 */

type SyncStatus = 'in-sync' | 'npm-ahead' | 'repo-ahead' | 'unpublished' | 'error';

interface PackageStatus {
  name: string;
  localVersion: string;
  npmVersion?: string;
  status: SyncStatus;
  /** Expected git tag for the currently published version */
  tag?: string;
  tagExists?: boolean;
  error?: string;
}

/**
 * Outcome of a registry lookup. A missing version is only meaningful when the lookup itself
 * succeeded, so "version is not published under this dist-tag" and "we could not reach the registry" have to stay
 * distinguishable - otherwise a flaky registry silently reports healthy packages as unreleased.
 */
type RegistryLookup = { ok: true; version?: string } | { ok: false; reason: string };

/** Statuses worth retrying: rate limiting and transient server-side failures. */
function isRetriableStatus(status: number | undefined): boolean {
  return status === 408 || status === 429 || (status !== undefined && status >= 500);
}

/** Read one tagged version, keeping unpublished versions distinct from registry failures. */
async function requestTaggedVersion(name: string, distTag: string): Promise<RegistryLookup> {
  const url = `https://registry.npmjs.org/${name.replace('/', '%2F')}`;
  let body: string;

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (response.status !== 200) {
      await response.body?.cancel();
      // A 404 is a real answer: the package was not found.
      return response.status === 404
        ? { ok: true, version: undefined }
        : { ok: false, reason: `registry responded HTTP ${response.status}` };
    }
    body = await response.text();
  } catch (error) {
    const timedOut = error instanceof DOMException && (error.name === 'TimeoutError' || error.name === 'AbortError');
    return {
      ok: false,
      reason: timedOut
        ? 'registry request timed out'
        : `registry request failed: ${error instanceof Error ? error.message : String(error)}`,
    };
  }

  try {
    const distTags: Record<string, unknown> | undefined = JSON.parse(body)?.['dist-tags'];
    if (!distTags || typeof distTags !== 'object' || Array.isArray(distTags)) {
      return { ok: false, reason: 'registry returned a malformed response' };
    }
    const version = distTags[distTag];
    if (version === undefined) {
      return { ok: true, version: undefined };
    }
    if (typeof version !== 'string' || !version) {
      return { ok: false, reason: `registry response has no valid "${distTag}" dist-tag` };
    }
    return { ok: true, version };
  } catch {
    return { ok: false, reason: 'registry returned a malformed response' };
  }
}

/**
 * Fetch an official dist-tag straight from the registry (much faster than shelling out to npm).
 *
 * Retries transient failures: this fires one request per public package, so brushing up against
 * rate limiting is realistic, and a diagnostic that quietly downgrades packages on a 429 is worse
 * than useless during an incident.
 */
async function fetchTaggedVersion(name: string, distTag: string, attempts = 3): Promise<RegistryLookup> {
  let last: RegistryLookup = { ok: false, reason: 'no attempt was made' };

  for (let attempt = 1; attempt <= attempts; attempt++) {
    last = await requestTaggedVersion(name, distTag);

    if (last.ok) {
      return last;
    }

    const status = Number(last.reason.match(/HTTP (\d+)/)?.[1]) || undefined;
    const retriable = status === undefined || isRetriableStatus(status);

    if (!retriable || attempt === attempts) {
      return last;
    }

    await new Promise(resolve => {
      setTimeout(resolve, 300 * 2 ** (attempt - 1));
    });
  }

  return last;
}

/** Run `fn` over `items` with bounded concurrency so we don't open 250 sockets at once. */
async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;

  // Never drop below a single worker: a limit of 0 (or a negative one) would spawn no workers at
  // all and resolve instantly with an array of holes, which looks like a clean run.
  const workerCount = Math.max(1, Math.min(Math.floor(limit) || 1, items.length));

  const workers = Array.from({ length: workerCount }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]);
    }
  });

  await Promise.all(workers);

  return results;
}

/** All tags on the remote, fetched in a single call. */
function getRemoteTags(remote: string): Set<string> | undefined {
  const result = spawnSync('git', ['ls-remote', '--tags', remote], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

  if (result.status !== 0) {
    return undefined;
  }

  const tags = new Set<string>();
  for (const line of (result.stdout || '').split('\n')) {
    const match = line.match(/refs\/tags\/(.+?)(\^\{\})?$/);
    if (match) {
      tags.add(match[1]);
    }
  }

  return tags;
}

export interface CheckReleaseSyncOptions {
  ref: string;
  config: string;
  remote: string;
  json: boolean;
  concurrency: number;
  checkTags: boolean;
}

/**
 * Read package versions and effective dist-tags using the working tree's repository beachball config.
 *
 * When the specified ref differs from HEAD, read package versions and beachball configs from that ref.
 * (Must assume `options.config` is unchanged since it's loaded with `require()`.)
 */
function getLocalVersions(
  options: CheckReleaseSyncOptions,
): Array<{ name: string; localVersion: string; distTag: string }> {
  const gitOptions = { cwd: workspaceRoot, encoding: 'utf8' } as const;
  const ref = execFileSync(
    'git',
    ['rev-parse', '--verify', '--end-of-options', `${options.ref}^{commit}`],
    gitOptions,
  ).trim();
  const head = execFileSync('git', ['rev-parse', '--verify', 'HEAD'], gitOptions).trim();
  const useRefPackageJson = ref !== head;
  if (useRefPackageJson) {
    console.warn(
      `\n[WARN] --ref "${options.ref}" (${ref}) differs from HEAD (${head}).\n` +
        'Reading package versions and Beachball settings from --ref, but assuming the repository ' +
        'Beachball config is unchanged from the working tree.\n',
    );
  }

  const config: BeachballConfig & { scope: string[] } = require(path.resolve(workspaceRoot, options.config));
  const scopedPaths = new Set(config.scope.map(normalizePath));
  const includedPackages = Object.values(getAllPackageInfo())
    .filter(info => !info.packageJson.private && scopedPaths.has(normalizePath(info.packagePath)))
    .sort((a, b) => a.packageJson.name.localeCompare(b.packageJson.name));

  if (!includedPackages.length) {
    throw new Error('No publishable packages matched the release scope in the working tree');
  }

  return includedPackages.flatMap(({ packageJson: info, packagePath }) => {
    let packageJson: { version: string; beachball?: BeachballConfig } = info;
    if (useRefPackageJson) {
      const gitPath = `${normalizePath(packagePath)}/package.json`;
      const result = spawnSync('git', ['show', `${ref}:${gitPath}`], gitOptions);
      if (result.status !== 0) {
        // Package may be added/deleted/renamed
        console.warn(
          `[WARN] Skipping ${info.name}: could not read ${gitPath} at ${options.ref}: ` +
            (result.error?.message ?? result.stderr.trim()),
        );
        return [];
      }
      packageJson = JSON.parse(result.stdout);
    }

    const localVersion = packageJson.version;
    if (typeof localVersion !== 'string') {
      throw new Error(`Missing or invalid package version for ${info.name} at ${options.ref}`);
    }

    // Get the effective dist-tag (this is an unfortunate duplication of logic from beachball since
    // we shouldn't import its internal helpers)
    const distTag =
      (packageJson.beachball?.tag ?? config.tag) ||
      (packageJson.beachball?.defaultNpmTag ?? config.defaultNpmTag) ||
      'latest';
    if (typeof distTag !== 'string' || !distTag) {
      throw new Error(`Invalid npm dist-tag for ${info.name}`);
    }
    return [{ name: info.name, localVersion, distTag }];
  });
}

/** Compare repository versions with the same npm dist-tags used by beachball publish. */
export async function checkReleaseSync(options: CheckReleaseSyncOptions): Promise<void> {
  const publicPackages = getLocalVersions(options);

  if (!options.json) {
    console.log(`Checking ${publicPackages.length} public package(s) at ${options.ref} against the npm registry...\n`);
  }

  const remoteTags = options.checkTags ? getRemoteTags(options.remote) : undefined;
  if (options.checkTags && !remoteTags && !options.json) {
    console.warn(`[WARN] Could not list tags on "${options.remote}" - tag checks will be skipped.\n`);
  }

  const statuses = await mapWithConcurrency(publicPackages, options.concurrency, async pkg => {
    const result: PackageStatus = {
      name: pkg.name,
      localVersion: pkg.localVersion,
      status: 'in-sync',
    };

    if (!semver.valid(pkg.localVersion)) {
      result.status = 'error';
      result.error = `${pkg.name}@${pkg.localVersion}: invalid package version`;
      return result;
    }

    const lookup = await fetchTaggedVersion(pkg.name, pkg.distTag);
    const npmVersion = lookup.ok ? lookup.version : undefined;
    result.npmVersion = npmVersion;

    // Only trust "no version" when the registry actually answered. A failed lookup must never be
    // reported as `unpublished`, because unpublished packages are dropped from the recovery set -
    // a transient 429 would otherwise hide a genuine desync.
    if (!lookup.ok) {
      result.status = 'error';
      result.error = lookup.reason;
      return result;
    }

    if (!npmVersion) {
      result.status = 'unpublished';
      return result;
    }

    if (npmVersion === pkg.localVersion) {
      result.status = 'in-sync';
    } else if (semver.valid(npmVersion) && semver.valid(pkg.localVersion)) {
      // Direction matters. `npm-ahead` means the registry's selected dist-tag is newer than the
      // selected ref's version, which can indicate the desync a failed release leaves behind.
      // `repo-ahead` is normal and benign: the selected dist-tag may lag unreleased work.
      result.status = semver.gt(npmVersion, pkg.localVersion) ? 'npm-ahead' : 'repo-ahead';
    } else {
      result.status = 'error';
      result.error = `Could not compare versions (repo="${pkg.localVersion}", npm="${npmVersion}")`;
    }

    // Tag check always uses the PUBLISHED version - that is the one a release should have tagged.
    const tag = `${pkg.name}_v${npmVersion}`;
    result.tag = tag;
    result.tagExists = remoteTags ? remoteTags.has(tag) : undefined;

    return result;
  });

  const npmAhead = statuses.filter(s => s.status === 'npm-ahead');
  const repoAhead = statuses.filter(s => s.status === 'repo-ahead');
  const errored = statuses.filter(s => s.status === 'error');
  const missingTags = statuses.filter(s => s.status !== 'unpublished' && s.tagExists === false);

  if (options.json) {
    console.log(
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          ref: options.ref,
          remote: options.remote,
          totals: {
            checked: statuses.length,
            inSync: statuses.filter(s => s.status === 'in-sync').length,
            npmAhead: npmAhead.length,
            repoAhead: repoAhead.length,
            unpublished: statuses.filter(s => s.status === 'unpublished').length,
            errored: errored.length,
            ...(options.checkTags && { missingTags: missingTags.length }),
          },
          npmAhead,
          repoAhead,
          errored,
          // Informational only - recovery does not recreate tags.
          ...(options.checkTags && { missingTags }),
        },
        null,
        2,
      ),
    );
    return;
  }

  console.log(`Checked: ${statuses.length}`);
  console.log(`  in sync:        ${statuses.filter(s => s.status === 'in-sync').length}`);
  console.log(`  npm ahead:      ${npmAhead.length}   <- needs recovery`);
  console.log(`  repo ahead:     ${repoAhead.length}   (normal: unreleased work)`);
  console.log(`  unpublished:    ${statuses.filter(s => s.status === 'unpublished').length}`);
  console.log(`  not checked:    ${errored.length}   (registry error or unparseable version)`);
  if (options.checkTags) {
    console.log(`  missing tags:   ${remoteTags ? missingTags.length : 'n/a'}   (informational only)`);
  }
  console.log();

  if (npmAhead.length) {
    console.log('Published to npm but NOT reflected in the repo (version desync):\n');
    console.log('  package'.padEnd(52) + 'repo'.padEnd(20) + 'npm');
    for (const pkg of npmAhead) {
      console.log(`  ${pkg.name.padEnd(50)}${pkg.localVersion.padEnd(20)}${pkg.npmVersion}`);
    }
    console.log();
  }

  if (errored.length) {
    console.log('Could not be checked - re-run before trusting the result above:\n');
    for (const pkg of errored) {
      console.log(`  ${pkg.name}: ${pkg.error}`);
    }
    console.log();
  }

  if (options.checkTags && missingTags.length) {
    console.log('Published versions with no git tag on the remote (informational - not recovered):\n');
    for (const pkg of missingTags) {
      console.log(`  ${pkg.tag}`);
    }
    console.log(
      '\n  Release tags are not recreated during recovery: a recovery commit is not the commit\n' +
        '  the release was built from, so tags against it would point at the wrong history.\n',
    );
  }

  if (!npmAhead.length) {
    if (errored.length) {
      console.log(
        `No version desync detected in the ${statuses.length - errored.length} package(s) that could be\n` +
          `checked, but ${errored.length} could not be compared (see above) - this is NOT a clean bill of health.\n`,
      );
    } else {
      console.log('No version desync detected - the repo and npm are in sync.\n');
    }
  }
}

if (require.main === module) {
  const argv = yargs
    .option('ref', {
      type: 'string',
      describe: 'Git ref whose package versions should be compared with npm',
      demandOption: true,
    })
    .option('config', {
      type: 'string',
      describe: 'Selected Beachball release configuration in the working tree',
      demandOption: true,
    })
    .option('remote', {
      type: 'string',
      describe: 'Git remote to check tags against',
      default: 'origin',
    })
    .option('json', {
      type: 'boolean',
      describe: 'Emit machine-readable JSON instead of a table',
      default: false,
    })
    .option('concurrency', {
      type: 'number',
      describe: 'Maximum parallel registry requests',
      default: 12,
    })
    .option('check-tags', {
      type: 'boolean',
      describe:
        'Also report published versions that have no git tag on the remote. Informational only - ' +
        'recovery does not recreate tags. Adds a slow ls-remote over tens of thousands of refs.',
      default: false,
    })
    .strict().argv;

  checkReleaseSync({
    ref: argv.ref,
    config: argv.config,
    remote: argv.remote,
    json: argv.json,
    concurrency: argv.concurrency,
    checkTags: argv['check-tags'],
  }).catch(err => {
    console.error('Failed to check release sync state:', err);
    process.exit(1);
  });
}
