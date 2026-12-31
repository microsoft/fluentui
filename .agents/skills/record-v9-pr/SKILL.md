---
name: record-v9-pr
description: Prepare optional, checked video evidence for a React v9 pull request, as its author or an independent reviewer. Keep recordings local until the person approves the final video, text and destination.
disable-model-invocation: true
argument-hint: <PR-number-or-URL> [author|reviewer]
allowed-tools: Bash Read Grep Glob
---

# Record a React v9 pull request

Prepare supplementary evidence for **$ARGUMENTS**, not a replacement for
`visual-test`, visual regression tests or any review check. Missing, declined or
unavailable video must never block a PR or affect its review score.
No labels trigger recording. This is not a PR Studio.

## 1. Read the PR and explain the decision

Read metadata, the full diff and checks using
[review-pr Phase 1](../review-pr/SKILL.md#phase-1-gather-pr-context).
Confirm the changed behavior concerns React v9, not v8, charting or web components.
Reuse [Phase 2's classification and optional video decision](../review-pr/SKILL.md#phase-2-classify-pr-type);
do not create a second classifier or change review scope.
State the recommendation and its reason in one sentence. The person can override
either recommendation, within the scope and safety rules.
If they decline, return the reason and continue the normal review without video.

Confirm author or reviewer use. In reviewer mode, independently derive the steps
and expected observation from the diff and public component contract. Do not copy
the author's claims or reuse their recording as your evidence.

## 2. Compare the same real inputs

Follow the [shared recording rules](references/v9-video-evidence.md) for safety,
tool selection, capture, final playback, approval and attachment handling.
Prefer the previews published by this repository's checks. Establish the base and
head commit/build identities; a moving `master` preview is not an exact PR baseline.
Never silently substitute a CSS patch, mocked component or different package
version and label it as the actual before/after builds.

Choose a short scenario that exposes the changed behavior. Keep the story,
public sample data, viewport, theme, motion preferences and input sequence the same
for both versions, resetting state first. Perform actual browser mouse, keyboard
or emulated touch input, not DOM event dispatch or direct state mutation.
Record both versions with readable, persistent **Before / base SHA** and
**After / head SHA** labels, including any build-identity uncertainty.
For a new component with no baseline, label it **New / head SHA** and show its
main states and interactions instead of inventing a before version.
If either build cannot be exercised safely or loaded correctly, explain the limit;
do not claim a verified comparison.

## 3. Watch and draft

Measure the complete final PR video and enforce the
[shared duration limit](references/v9-video-evidence.md#capture-and-inspect)
before approval. After shortening or re-recording, measure and inspect the new
final file again. Watch the exact final silent video all the way through.
Check every accompanying claim against what it shows; distinguish separately
measured results from visible observations. Remove unsupported claims.
Present the playable local file and its absolute path alongside the finished text:

```markdown
### Optional video evidence

<PR link; author comparison or independent reviewer check>

Before: <base SHA and exact preview/build>
After: <head SHA and exact preview/build; or New, no baseline>
Browser: <actual name/version, OS, viewport, input and touch emulation if used>
Duration: <measured complete final file duration in seconds; within the PR limit>

Steps (the same on both builds, or main states for a new component):

1. <real input and starting state>
2. <real input and observation>

Observed: <only what the final recording shows; note incidental rendering errors>
Not tested: <other browsers, physical touch, screen readers and other limits>
Video: saved locally, not attached - <absolute file path supplied separately>
```

In author mode, show the complete proposed PR description with this evidence section,
preserving the repository template and existing content. In reviewer mode, show the
complete proposed evidence comment, but keep both video and text local by default.
Do not post an ordinary review containing local artifact paths.

## 4. Approval and handoff

Ask the person to approve the exact final video, finished text and destination.
No response means no upload or write, even in an otherwise unattended task.
Reviewer publication also requires the reviewer to choose to attach it.
Approval to post a normal `review-pr` review does not approve uploading video.

After approval, use the shared attachment preflight and verification:
authors attach to the PR **description**, reviewers to the approved PR comment.
Use `gh pr edit` for an existing author PR; do not create a duplicate PR.
If CLI upload is unavailable, return the complete text and usable local file with
the shared browser drag-and-drop instructions and accurate attachment status.
Close only owned browser resources. Report actual checks and untested limits.
