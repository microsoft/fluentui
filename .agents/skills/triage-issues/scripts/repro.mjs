import { execFileSync } from 'node:child_process';
import { accessSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const allowedSteps = { click: 1, fill: 2, press: 1, hover: 1, resize: 2 };
// Public sandboxes and Fluent-hosted Storybooks (including subdomains, e.g. *.csb.app previews).
const allowedHostSuffixes = [
  'stackblitz.com',
  'stackblitz.io',
  'webcontainer.io',
  'webcontainer-api.io',
  'codesandbox.io',
  'csb.app',
  'jsfiddle.net',
  'jshell.net',
  'codepen.io',
  'cdpn.io',
  'fluentui.dev',
];
// Exact hosts only: core.windows.net is shared Azure hosting, so its other subdomains are untrusted.
const allowedHosts = ['fluentuipr.z22.web.core.windows.net'];
const loopbackHosts = ['localhost', '127.0.0.1', '[::1]'];

// Remote targets must use HTTPS on an allowlisted host. A loopback target may only be a locally
// started Storybook story iframe on an explicit port, never another local service or a private address.
export function allowedReproUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    return false;
  }
  const host = url.hostname.replace(/\.$/, '');
  if (loopbackHosts.includes(host)) {
    return url.port !== '' && url.pathname === '/iframe.html' && url.searchParams.has('id');
  }
  return (
    url.protocol === 'https:' &&
    (allowedHosts.includes(host) || allowedHostSuffixes.some(suffix => host === suffix || host.endsWith(`.${suffix}`)))
  );
}

function runCli(args, { cwd, timeout }) {
  const env = { ...process.env };
  delete env.GH_TOKEN;
  delete env.GITHUB_TOKEN;
  return execFileSync('npx', ['-y', '@playwright/cli@0.1.1', ...args], {
    cwd,
    env,
    timeout,
    encoding: 'utf8',
    stdio: 'pipe',
    maxBuffer: 20 * 1024 * 1024,
  });
}

// Capture only. A screenshot is not an assertion that the reported bug reproduces.
export function capture(candidate, directory, { cli = runCli, now = Date.now } = {}) {
  if (!allowedReproUrl(candidate.url)) {
    throw new Error(
      'Expected an approved HTTP(S) URL: an allowlisted HTTPS sandbox or Storybook host, or a local Storybook iframe',
    );
  }
  // Open exactly the parsed, checked URL rather than the raw string.
  const url = new URL(candidate.url).href;
  if (
    !Number.isSafeInteger(candidate.number) ||
    candidate.number < 1 ||
    !Array.isArray(candidate.steps) ||
    candidate.steps.length > 20 ||
    candidate.steps.some(
      step =>
        !Array.isArray(step) ||
        !Object.hasOwn(allowedSteps, step[0]) ||
        step.length !== allowedSteps[step[0]] + 1 ||
        step.some(value => typeof value !== 'string' || value.startsWith('-')),
    )
  ) {
    throw new Error('Expected at most 20 supported interaction steps');
  }
  const session = `triage-${candidate.number}-${randomUUID()}`;
  const cwd = resolve(directory, session);
  mkdirSync(cwd, { recursive: true, mode: 0o700 });
  const deadline = now() + 180_000;
  const evidence = [];
  const result = { result: 'cannot_determine', reason: '', directory: cwd, evidence };
  const command = (args, filename, cleanup = false) => {
    const remaining = cleanup ? 15_000 : Math.min(30_000, deadline - now());
    if (remaining <= 0) {
      throw new Error('Reproduction exceeded the 180-second capture budget');
    }
    const output = cli([`-s=${session}`, ...args], { cwd, timeout: remaining });
    writeFileSync(resolve(cwd, filename), output, { mode: 0o600 });
    evidence.push(filename);
    if (/^### Error\b|^Error:/m.test(output)) {
      throw new Error(`Browser command failed; see ${filename}`);
    }
    return output;
  };
  try {
    command(['--help'], 'cli-help.txt');
    command(['open', '--help'], 'open-help.txt');
    command(['screenshot', '--help'], 'screenshot-help.txt');
    command(['open', url, '--browser=chrome'], 'open.txt');
    command(['snapshot'], 'before.txt');
    for (const [index, step] of candidate.steps.entries()) {
      command(step, `step-${index + 1}.txt`);
      command(['snapshot'], `step-${index + 1}-snapshot.txt`);
    }
    command(['screenshot', '--filename=screenshot.png'], 'screenshot.txt');
    accessSync(resolve(cwd, 'screenshot.png'));
    evidence.push('screenshot.png');
    command(['snapshot'], 'dom.txt');
    command(['console'], 'console.txt');
    result.result = 'captured';
    result.reason = 'Inspect the screenshot, DOM, console and interaction logs before classifying';
  } catch (error) {
    result.reason = `Capture unavailable or inconclusive: ${error.message}`;
  } finally {
    try {
      command(['close'], 'close.txt', true);
    } catch (error) {
      result.cleanup_error = `Could not close this browser session: ${error.message}`;
    }
    writeFileSync(resolve(cwd, 'result.json'), JSON.stringify(result, null, 2), { mode: 0o600 });
  }
  return result;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length !== 4) {
      throw new Error('Use repro.mjs CANDIDATE.json EVIDENCE_DIRECTORY');
    }
    const result = capture(JSON.parse(readFileSync(process.argv[2], 'utf8')), process.argv[3]);
    process.stdout.write(`${JSON.stringify(result)}\n`);
    process.exitCode = result.result === 'captured' && !result.cleanup_error ? 0 : 1;
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 2;
  }
}
