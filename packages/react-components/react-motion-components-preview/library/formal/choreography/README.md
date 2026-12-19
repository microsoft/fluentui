# `@fluentui/react-motion-components-preview` Formal Verification: Choreography

This directory contains LemmaScript + Dafny proofs for the two non-trivial choreography lowering kernels in `@fluentui/react-motion-components-preview`:

1. **`choreographyTimingKernels`** (`src/choreography/choreography.ts`): active span (`0 * Infinity === 0`), raw vs. observable end clamping, shift equivariance, parallel extent algebra, sequence cursor advancement, universal empty-subtree transparency (including after unbounded steps and under negative gaps), stagger rank/start timing, and trailing hold spacer emission (`47` verified obligations, `7/7` defect mutations rejected).
2. **`choreographyFillKernels`** (`src/choreography/choreography.ts`): chronological fill normalization, backwards-fill stripping (`both` -> `forwards`, `backwards` -> `none`, preserving explicit `auto`), mixed-property atom splitting, per-target isolation, and equal-start preservation (`63` verified obligations, `5/5` defect mutations rejected).

No LemmaScript or Dafny packages are added to Fluent UI's `package.json` or `yarn.lock`. Verification runs via Penner's pinned toolchain (`lemmascript@0.6.18` and `dafny 4.11.0`).

## Running verification

From `/workspaces/penner`:

```bash
node scripts/lemmascript-verifier.mjs \
  /workspaces/fluentui-presence-model/packages/react-components/react-motion-components-preview/library/formal/choreography/choreographyTimingKernels.manifest.json \
  --mutations

node scripts/lemmascript-verifier.mjs \
  /workspaces/fluentui-presence-model/packages/react-components/react-motion-components-preview/library/formal/choreography/choreographyFillKernels.manifest.json \
  --mutations
```

To run the Jest differential correspondence tests from `/workspaces/fluentui-presence-model`:

```bash
yarn nx run react-motion-components-preview:test --testPathPatterns="formal/choreography/"
```

---

## 1. `choreographyTimingKernels` (`47` verified, `0` errors, `7/7` defects rejected)

All 47 obligations verify with zero `assume`, `havoc`, `import`, or `{:axiom}` escapes, over exact mathematical `real` timing values, with non-vacuity witnesses for every quantified law:

- **`ActiveSpanExactAndNonNeg`**: `0 * Infinity` resolves to finite `0`; positive duration with unbounded iterations is unbounded; finite positive products are exact and non-negative.
- **`AtomTimingExactAndEndDelay` & `NegativeDelayNoPrematureClamp`**: Raw end includes `endDelay` and is never clamped at the leaf so outer layer delays cancel negative inner delays without inventing time.
- **`ShiftSummaryAlgebra` & `ParallelMaxAlgebra`**: Translation shifts and parallel max commute on canonical timeline summaries, and shifting an empty subtree keeps it empty.
- **`SequenceFoldShiftEquivariance` & `SequenceOverlapPreservesMaxExtent`**: Sequence folding is equivariant under origin shifts and preserves the maximum extent when a shorter overlapping step ends earlier than a prior step.
- **`SequenceEmptyChildIsTransparent` & `SequenceEmptyChildTransparentAnywhere`**: Empty subtrees (`[]`, `sequence([])`, zero-match `layer`, empty `stagger`) are universally transparent at any position, including after unbounded steps and under negative gaps.
- **`StaggerRankContract` & `MemberStartContract`**: Reverse stagger ordering is an involution over `[0, n)` with uniform `interval` spacing.
- **`SpacerExactContract` & `EmptyShiftedNeverEmitsSpacer`**: Trailing hold spacers emit only when a finite authored extent exceeds `maxPaintEnd`, with exact `(delay, duration)` bridging the gap; empty shifted subtrees never emit spacers.

## 2. `choreographyFillKernels` (`63` verified, `0` errors, `5/5` defects rejected)

All 63 obligations verify with zero `assume`, `havoc`, `import`, or `{:axiom}` escapes:

- **`EffectiveFillContract` & `WithoutBackwardTableAndIdempotence`**: Explicit `auto` fill is never rewritten to `forwards`; stripping backwards fill is idempotent (`both -> forwards`, `backwards -> none`).
- **`StableOrderPermutationAndSorted`**: Chronological ordering by `(signedStart, ordinal)` is a stable permutation.
- **`PartitionPropertiesDisjointCoverAndIsolated` & `MixedAtomSplitsRepeatedAndFresh`**: Mixed-property atoms split into repeated properties (backwards fill stripped) and fresh properties (original fill preserved), isolated by `(effectTargetId, propertyId)`.
- **`EqualStartNotStripped`**: Earlier-seen checks use strict `< currentStart`, preserving backwards fill on simultaneous atoms.
- **`NormalizeTimelineFillConservationOrderAndNoConflict` & `OutOfOrderEmissionNormalizedChronologically`**: Chronological normalization conserves every property contribution, maintains non-decreasing start times, and eliminates earlier/later backwards-fill conflicts regardless of raw emission order.
