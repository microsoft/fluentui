# `@fluentui/react-motion` Formal Verification: Presence Parameter Algebra

This directory contains a LemmaScript + Dafny formalization (`presenceAlgebraKernels.ts` / `presenceAlgebraKernels.dfy`) for the functional presence parameter architecture in `createPresenceComponent` and `createPresenceComponentVariant`.

No LemmaScript or Dafny packages are added to Fluent UI's `package.json` or `yarn.lock`. Verification runs via Penner's pinned toolchain (`lemmascript@0.6.18` and `dafny 4.11.0`).

## Running verification

From `/workspaces/penner` (or with `lsc` and `dafny` on `PATH`):

```bash
cd packages/react-components/react-motion/library/formal && \
  node /workspaces/penner/apps/storybook/node_modules/lemmascript/tools/dist/lsc.js \
  check --backend=dafny --time-limit=15 --extra-flags=--cores=2 presenceAlgebraKernels.ts
```

To run the Jest differential correspondence tests from the Fluent UI worktree root:

```bash
yarn nx run react-motion:test --testPathPatterns="presenceAlgebraKernels.test.tsx"
```

## Model and proven laws (85 verified, 0 errors)

All 85 obligations verify with zero `assume`, `havoc`, `import`, or `{:axiom}` escapes.

The model represents parameter objects over a finite key universe using three-state cells (`absent | undef | val(id)`) to distinguish omitted keys, explicit `undefined` values (such as those produced by idiomatic JS destructuring `({ toOpacity, duration }) => ({ toOpacity, exitDuration: duration })`), and defined values (including `0`, `false`, and `""`):

1. **`StripUndefinedExactAndIdempotent`**: `stripUndefinedKernel` maps `undef -> absent`, preserves `val(id)` and `absent`, and is idempotent.
2. **`SpreadMergeMonoid` and `DefinedMergeMonoid`**: both shallow spread and defined-override merge are associative with `AllAbsent` as right identity (and two-sided identity for spread).
3. **`CoupledPoseMergeAssociative` and `CoupledPoseMergeRightIdentity`**: whole-pose atomic merging for coupled multi-axis poses (such as `Slide`'s `(fromX, fromY)`, `(inX, inY)`, `(toX, toY)`) is associative across arbitrary nesting depth and disjoint group layouts.
4. **`NaiveSpreadCoupledMergeNotAssociativeWitness`**: formal counterexample proving why coupled multi-axis merges must use defined-override semantics rather than raw object spread on inactive groups (`[val(1), val(2)]`, `[val(5), absent]`, `[undef, absent]` breaks associativity under spread).
5. **`VariantFlatteningEquivalenceSpread` and `VariantFlatteningEquivalenceCoupled`**: pre-merging nested `createPresenceComponentVariant` defaults into a single flat layer produces identical parameters to nested wrapper closures across Root, `.In`, and `.Out`.
6. **`DestructuredInPreservesVariantDefaultsAndIsolates` and `DestructuredOutPreservesVariantDefaultsAndIsolates`**: idiomatic destructuring adapters combined with `stripUndefined` preserve all variant defaults on omitted props and isolate forbidden directional slots.
7. **`SingleAxisOutMotionVariantPrecedence`**: under `createMotionComponentVariant(Variant.Out, ...)`, single-axis `.Out` timing (`duration` -> `exitDuration`, `easing` -> `exitEasing`, `delay` -> `exitDelay`) and `toPose` obey strict priority `runtimeOut > motionVariantOut > presenceDefaults` across omitted props and forwarded `undefined` values, with zero silent prop drops.
8. **`DualAxisPR37215SilentDropCounterexample`**: formal counterexample showing that allowing both `duration` and `exitDuration` on `.Out` (as in `microsoft/fluentui#37215`) silently drops runtime `duration={300}` when a motion variant sets `exitDuration={500}`.
9. **`SlideCoupledPoseNonVacuityAndNoDiagonalLeak`**: parameterless concrete witness for Slide's 3 coupled pose groups showing non-vacuity of `ValidCoupledGroups` and zero diagonal leakage across base, variant, and runtime overrides.
