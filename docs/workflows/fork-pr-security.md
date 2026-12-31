# Fork PR to Privileged Workflows

Fork PR workflows require explicit maintainer approval before running. This
repository setting is defense in depth; the workflow files themselves do not
enforce approval. Approval permits execution but does not attest artifacts.

Both producers use read-only GitHub permissions. Their `workflow_run` consumers
check for an upstream PR event and successful run, use trusted default-branch
code, and download artifacts from that exact run. The repository-owner check
does not exclude forks.

## Bundle Size

[Bundle Size PR](../../.github/workflows/bundle-size.yml) uploads `pr.txt` and
`monosize-report.md` for master-targeting PRs. The
[consumer](../../.github/workflows/bundle-size-comment.yml) validates PR/run
identity, then posts the Markdown unchanged as a sticky comment. The consumer
has `contents: read`, `actions: read`, and `pull-requests: write`.

The existing Monosize threshold check and producer job summary are unchanged.
Approved PR code can replace the Markdown artifact, so approval and identity
checks do not validate its content or measurements. Arbitrary Markdown
publication remains an explicit residual risk; this change adds no sanitizer
or renderer.

## VRT

[VRT PR](../../.github/workflows/pr-vrt.yml) uploads screenshots and
`screenshots-report.json`, plus a separate PR-number artifact. Its
[consumer](../../.github/workflows/pr-vrt-comment.yml) reads the manifest before
checking PR identity. For affected projects, it logs in to Azure with OIDC
**before** identity validation, then invokes the VR Approval CLI.

The VRT consumer has `contents: read`, `actions: read`, `pull-requests: write`,
and `id-token: write`. Screenshots/manifests remain PR-produced inputs; this
documentation is not a VRT audit or redesign.

## Shared Identity Checks

The [validator](../../.github/scripts/validate-pr-number.js) accepts only
positive decimal safe-integer PR numbers. It checks the workflow-run destination,
the selected PR's base and head repositories, source branch, and head SHA.
Populated run associations must include that PR; empty or `null` associations
are allowed when source identity matches. The fork head must match the run
source, not the upstream repository. The validator also serves website
deployment workflows.

The validator has focused tests next to it in `.github/scripts`. Run them through
the existing Nx/Jest setup (Jest's root is pointed at the GitHub scripts folder):

```bash
yarn nx run scripts-github:test --rootDir=../../.github/scripts --testPathPatterns=validate-pr-number.test.js --skipNxCache --passWithNoTests=false
yarn nx run scripts-github:type-check --skipNxCache
```

The test/type-check inputs include these GitHub scripts.
Maintainers should verify the external approval setting and authorize live
workflow checks separately. Local tests do not attest artifact contents or
verify Azure federation.
