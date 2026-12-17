---
name: release-recovery
description: >-
  Recover an official release with beachball bump after successful publication or beachball sync after a failed or partial publish. Use the pipeline's configuration, require approval before changes, and submit a PR for recovery.
disable-model-invocation: true
argument-hint: '[pipeline-url] [--branch master]'
---

# Release recovery

Move the repository forward to match versions published to npm. **The public npm registry (`https://registry.npmjs.org`) is the source of truth**, regardless of the failed run's registry settings. Obtain explicit approval before recovery.

## Scope

Use this skill **only for official releases**. The steps will choose the recovery mode from the failed run's job/step results, or ask the user when pipeline metadata is unavailable. The modes are based on Beachball's [publish failure recovery guide](https://microsoft.github.io/beachball/guides/publish-recovery).

Neither mode recreates Git release tags; those must be restored against the original release history, not the recovery commit, which requires a separately approved task.

Out of scope:

- **Nightly and experimental releases:** these temporary versions aren't checked in to git, so no recovery is required.
- **Nothing published:** fix the root cause and rerun the normal release.

## Guardrails

- Never unpublish, deprecate or attempt to republish an existing npm version to "fix" a mismatch.
- Never commit directly to the target release branch; always go through a PR.
- Never bypass git hooks or PR validation with `--no-verify`, an admin override or weakened checks.
- Never `git add -A`; stage only reviewed recovery files.
- Never request or print a GitHub or npm token.
- Never publish packages as part of recovery. In `sync` mode, preserve original change files for the user's next release.

## Inputs and recorded values

Record these values as they are resolved:

<!-- prettier-ignore -->
| Variable | Source |
| -------- | ------ |
| `PIPELINE_URL` | Failed-run URL supplied as an argument or in Step 2; unset for the explicit no-metadata fallback |
| `REMOTE` | Remote verified in Step 1 to point to `microsoft/fluentui`, used for fetching and pushing |
| `TARGET_BRANCH` | `--branch` input without a remote prefix, defaulting to `master` |
| `TARGET_REF` | `REMOTE/TARGET_BRANCH`, constructed in Step 1 |
| `RECOVERY_MODE` | Recovery mode selected in Step 2: `bump` or `sync` |
| `RELEASE_SHA` | Source commit SHA established in Step 2 |
| `SOURCE_BRANCH` | Run's `sourceBranch` recorded in Step 2; unset without pipeline metadata |
| `PIPELINE_YAML` | Pipeline YAML file path retrieved via Azure CLI or selected by the user in Step 2 |
| `RELEASE_CONFIG` | Beachball configuration file path resolved in Step 4 |
| `RECOVERY_BRANCH` | Recovery branch created from `RELEASE_SHA` in Step 3 |
| `PR_BODY_FILE` | Temporary file prepared from the repository's PR template in Step 10 |

## Workflow

### Step 1 — Establish context

Confirm tooling, remotes, current branch and working-tree status:

```bash
gh auth status
git remote -v
git branch --show-current
git status --porcelain
```

If the working tree has uncommitted changes, stop and ask the user to deal with them. Recovery rewrites `package.json`, changelogs and lockfiles and must not mix with unrelated edits.

Select `REMOTE` automatically if exactly one configured remote points to `microsoft/fluentui`. Otherwise, ask the user to resolve the issue.

Set `TARGET_BRANCH` to `--branch` or `master` by default. It must not include a remote prefix; preserve branch slashes such as `release/9.x`. Set `TARGET_REF` to `"$REMOTE/$TARGET_BRANCH"`.

### Step 2 — Determine pipeline and recovery mode

Fetch `TARGET_BRANCH` from `REMOTE`:

```bash
git fetch "$REMOTE" "refs/heads/$TARGET_BRANCH:refs/remotes/$REMOTE/$TARGET_BRANCH"
```

Set `PIPELINE_URL` from the optional `pipeline-url` argument. The URL must have the form `https://dev.azure.com/<org>/<project>/_build/results?buildId=<id>`. If unset, ask the user to choose:

1. Provide the failed run URL as `PIPELINE_URL` and use its metadata.
2. Proceed without metadata and select the official-release pipeline YAML and recovery mode below.

Wait for their answer; never select the fallback automatically.

#### With a pipeline URL

Get run metadata, release steps, failed records and their logs using the Azure CLI:

```bash
node -r ./scripts/ts-node/src/register scripts/executors/src/inspect-release-run.ts "$PIPELINE_URL"
```

Follow the script's prerequisite and authentication guidance. If it can't retrieve the metadata or timeline, report the failure and wait for the user to provide another `PIPELINE_URL` to retry or choose "Without pipeline metadata" and unset it. Never select the fallback automatically.

Set `RELEASE_SHA` to the full `run.sourceVersion`, `SOURCE_BRANCH` to `run.sourceBranch`, and `PIPELINE_YAML` to `pipelineYaml`. If `RELEASE_SHA` is unavailable locally, fetch it from `REMOTE`. If that fails, stop; do not substitute a newer branch tip.

Review `steps`, `failures` and their downloaded `logs`, including failures preceding skipped steps. Confirm the steps and jobs against [release.yml](../../../.devops/templates/release.yml); missing or ambiguous records are not evidence of success or failure. Stop and ask the user if evidence needed to determine the outcome or cause is unavailable. Review logs without exposing credentials.

Obtain separate approval for credential or infrastructure repairs:

- If `esrpPublish` failed:
  1. Investigate its logs and record the cause and required repairs before recommending a retry or another release (link the [Fluent UI ESRP guide](https://aka.ms/fluentui-esrp) if needed).
  2. Identify the exact package names and versions intended for the run from the `packPackages` logs.
  3. Check each on public npm, for example with `npm view "$PACKAGE@$VERSION" version --registry https://registry.npmjs.org --json`; distinguish `E404` from other lookup failures and stop on the latter.
  4. Confirm publication using the run's ESRP evidence: an existing version may predate the run. If any packages were published by this run, set `RECOVERY_MODE=sync`. If none were published, stop and instruct the user to fix the root cause and rerun the release. If uncertain, stop and ask the user to verify publication.
- If `esrpPublish` succeeded but `gitPush` failed or was skipped, investigate the `gitPush` logs for auth issues, merge conflicts or network failures. Work with the user to address the root cause, then set `RECOVERY_MODE=bump`.
- Do not choose a mode from the overall run result alone. If `esrpPublish` was skipped, cancelled, incomplete or its outcome is unknown, stop and clarify the outcome.

When finished reviewing, remove `logDirectory` and its files.

#### Without pipeline metadata

Ask the user which mode to use. Wait for their answer and record it as `RECOVERY_MODE`; do not infer it:

- `bump`: reproduce version bumps and changelogs. Requires the user's confirmation that the `esrpPublish` step completed successfully.
- `sync`: align versions with npm and preserve change files for another release after the recovery PR merges.

This fallback requires neither failed-run logs nor a verified root cause. Record that the original release commit and root cause are unverified and newer change files may be included.

Also ask which official release pipeline YAML was used. Wait for their answer and record it as `PIPELINE_YAML`.

Set `RELEASE_SHA` to the fetched branch's commit SHA:

```bash
RELEASE_SHA="$(git rev-parse --verify "${TARGET_REF}^{commit}")"
```

### Step 3 — Create the recovery branch

Confirm the working tree is still clean. If not, stop and ask the user to deal with the changes.

Ask the user to approve creating and switching to a recovery branch at `RELEASE_SHA`. Wait for approval, then run:

```bash
RECOVERY_BRANCH="release-recovery/$(date -u +%Y%m%d-%H%M%S)"
git switch --no-track -c "$RECOVERY_BRANCH" "$RELEASE_SHA"
```

Install dependencies, then stop and ask if the working tree is no longer clean:

```bash
yarn install
```

### Step 4 — Resolve release settings

Resolve `RELEASE_CONFIG` from `PIPELINE_YAML`'s `beachballConfig` value, including any parameter references. Do not use the repo's default Beachball config.

Read the effective branch from `RELEASE_CONFIG` to verify `TARGET_BRANCH`:

```bash
yarn beachball config get branch --config "$RELEASE_CONFIG"
```

Compare the returned branch with `TARGET_BRANCH`, removing any remote prefix. If they differ, stop and ask the user to correct the branch input or selected pipeline. If the branch input changes, repeat Steps 1–3.

When available, also compare `SOURCE_BRANCH` with `TARGET_BRANCH`, ignoring the `refs/heads/` prefix. Clarify mismatches, and stop if the command fails or the branch is invalid or ambiguous.

For `bump` mode:

- With pipeline metadata, verify that `RELEASE_SHA` is an ancestor of `TARGET_REF`; stop if the check fails.
- Record pipeline-supplied `beachball publish` option overrides in `PIPELINE_YAML`, expanding parameters and in-repo template references.

### Step 5 — Diagnose (read-only)

For `sync` mode, skip to Step 6.

For `bump`, compare versions at `TARGET_REF` with current npm dist-tags to identify missing published versions or a previously repaired version mismatch:

```bash
node -r ./scripts/ts-node/src/register ./scripts/executors/src/check-release-sync.ts --ref "$TARGET_REF" --config "$RELEASE_CONFIG" --remote "$REMOTE"
```

Package versions and package Beachball settings come from `TARGET_REF`; `RELEASE_CONFIG` is loaded from the working tree and assumed unchanged. The diagnostic warns if the ref differs from `HEAD` and skips unreadable packages with a warning.

Use `--json` for parsing or `--check-tags` to report missing Git release tags on `REMOTE`. Tag findings are informational.

<!-- prettier-ignore -->
| Status | Meaning and action |
| ------ | ------------------ |
| `in-sync` | Versions match; no mismatch to recover. |
| `npm-ahead` | npm's version is newer; check against the release being recovered. |
| `repo-ahead` | Repo is newer; informational, possibly unreleased work. |
| `unpublished` | Package or selected dist-tag is absent; informational, will be published with the next release. |
| `error` | Lookup failed, registry metadata was malformed, or a package or npm version was invalid. |

If any packages have `error` status, stop, resolve the failures and rerun the diagnostic. Warnings about skipped packages or configuration assumptions are not `error` results.

After reviewing the pipeline evidence and diagnostic results, stop and report no further recovery is needed if explicit evidence shows this run was already recovered (for example, another recovery PR was merged into `TARGET_BRANCH`). Matching versions alone are insufficient; if uncertain, continue to approval and the replay and verification in Steps 7–8.

### Step 6 — Present the plan and get approval

For either mode, present a plan containing:

- `RECOVERY_MODE` and why it applies: pipeline evidence (`PIPELINE_URL`, failed step, known cause and any repairs) or the user's explicit no-URL fallback choice. For fallback `bump`, include their confirmation of successful publication.
- `REMOTE`, `TARGET_REF`, `RELEASE_SHA` and `RELEASE_CONFIG`.
- The exact bump or sync command using `RELEASE_CONFIG`, including resolved pipeline versioning overrides from Step 4.
- For `bump`, diagnostic results and a table of version differences: package, version at `TARGET_REF` and selected npm dist-tag version.
- Verification, recovery commit, integration with `TARGET_REF` only if required, change-file commit and recovery PR. Exclude publishing and Git tag creation.
- For `sync`, explain that original change files remain and another release is needed after the PR merges.

Explain that Steps 7–8 will run the command, determine whether it produces changes and verify the full change set. Do not require a complete change inventory before approval.

Explicitly ask the user to approve the plan or cancel before further steps.

### Step 7 — Apply recovery

Only after Step 6's approval, run the approved Beachball command for `RECOVERY_MODE`, using `RELEASE_CONFIG` and approved pipeline overrides.

In both modes, derive the package scope from `RELEASE_CONFIG` and any approved scope overrides, not packing logs or artifacts.

Use the Step 3 recovery branch; do not create another. Verify that it is still checked out, the working tree is clean and `HEAD` equals `RELEASE_SHA`. Stop and ask about intervening commits or edits rather than discarding them.

#### Bump mode

Run `beachball bump`, including the pipeline versioning overrides from Step 4 and disabling automatic fetching:

```bash
yarn beachball bump --config "$RELEASE_CONFIG" --no-fetch
```

Do **not** run `beachball sync` first or add change files from after `RELEASE_SHA`: either can change the replay.

Since `bump` does not run Beachball's `precommit` hook, run it from the selected config; do not run `prepublish`:

```bash
node -e 'require(require("path").resolve(process.argv[1])).hooks.precommit(process.cwd())' "$RELEASE_CONFIG"
```

Check the output logs for errors. Stop and resolve any failure before proceeding.

#### Sync mode

Run `beachball sync` with `RELEASE_CONFIG`, overriding the registry to use public npm:

```bash
yarn beachball sync --config "$RELEASE_CONFIG" --registry https://registry.npmjs.org --no-fetch --verbose
```

Do not run `bump` or use `--force`. `sync` moves versions forward to match npm and updates in-repo dependency ranges and supported lockfiles. It does not publish, update changelogs, consume change files, create Git tags or commit.

Check the sync output for `Failed to get or parse npm info`. If present, stop and resolve the registry lookup failure, even if sync succeeded or produced no changes.

### Step 8 — Verify and commit recovery

Continue to Steps 9–11 only after verifying and committing the recovery changes.

#### Verify

Review the recovery diff and identify changed packages and their resulting versions.

- For `bump`, verify every changed, publishable version exists in the public npm registry: `npm view "$PACKAGE@$VERSION" version --registry https://registry.npmjs.org --json`. Record intentional non-publishing exclusions separately. Review dependency ranges, changelogs and change-file deletions for unexpected changes. Consumed `type: none` files do not bump versions, so more change files may be deleted than packages are bumped.
- For `sync`, verify each changed package version against its effective npm dist-tag on public npm. Unpublished packages and newer local versions may remain unchanged.

For either mode, record the verified package/version set for the PR and integration checks. Stop on any mismatch or required registry lookup failure; never hand-edit versions to force agreement. If there are no changes, report that there is nothing to commit; do not manufacture a recovery.

#### Commit

Stage only reviewed recovery files, including any newly generated files. Keep repository git hooks enabled for all commits; the bump mode's manual fixups replace Beachball's hook, not the repository's:

```bash
git commit -m "release: applying package updates (manual recovery)" -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

### Step 9 — Integrate only if required

A recovery branch starting at `RELEASE_SHA` does not require rebasing onto the latest target. Integrate with `TARGET_REF` only to resolve PR merge conflicts; otherwise proceed to Step 10 with the verified recovery commit.

If integration is required, fetch `TARGET_BRANCH` from `REMOTE`, then rebase the recovery commit onto `TARGET_REF`:

```bash
git fetch "$REMOTE" "refs/heads/$TARGET_BRANCH:refs/remotes/$REMOTE/$TARGET_BRANCH"
git rebase --onto "$TARGET_REF" "$RELEASE_SHA" "$RECOVERY_BRANCH"
```

Do not rerun `beachball bump` or `beachball sync`. On conflicts, stop and ask rather than automatically resolving generated files. Preserve newer target-branch changes. If `TARGET_REF` contains newer released versions of packages being recovered, stop and ask whether recovery is still needed; do not overwrite those versions.

After a successful rebase, always run `yarn install`. Review resulting tracked-file changes, revalidate recovery changes affected by integration using Step 8's checks, and commit necessary recovery updates.

### Step 10 — Generate change files and submit the PR

Generate and commit `type: none` change files for the recovery using `RELEASE_CONFIG`. These satisfy PR checks without causing version bumps or changelog entries.

```bash
yarn beachball change --config "$RELEASE_CONFIG" --type none --no-commit --message "release recovery: versions already published to npm"
git commit -m "chore: add release recovery validation files" -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

Prepare `PR_BODY_FILE` using the repo's PR template. Include `RECOVERY_MODE`, `PIPELINE_URL` if available, `RELEASE_SHA`, root cause and resolution, and registry verification results. For metadata-based `bump`, include Step 2's publication evidence; without metadata, disclose the unverified source and cause.

Confirm the working tree is clean, then push and open the PR against `TARGET_BRANCH`:

```bash
git push "$REMOTE" HEAD
gh pr create --repo microsoft/fluentui --base "$TARGET_BRANCH" --title "release: applying package updates (manual recovery)" --body-file "$PR_BODY_FILE"
```

### Step 11 — Report

Leave the recovery branch checked out for review and report:

- Recovery PR URL and `PIPELINE_URL`, if available.
- Recovered packages and verified versions.
- Root cause and resolution, or the unverified replay source and unknown cause.
- Anything skipped or unverified, with reasons, and any separately approved follow-up.

For `sync` mode, tell the user to start another normal release only after the recovery PR is merged and any underlying publish issue is addressed. Do not start that release as part of this skill.
