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

## Model and proven laws (58 verified, 0 errors)

All 58 obligations verify with zero `assume`, `havoc`, `import`, or `{:axiom}` escapes.

The model represents parameter objects over a finite key universe using three-state cells (`absent | undef | val(id)`) to distinguish omitted keys, explicit `undefined` values (such as those produced by idiomatic JS destructuring `({ toOpacity, duration }) => ({ toOpacity, exitDuration: duration })`), and defined values (including `0`, `false`, and `""`):

1. **`StripUndefinedExactAndIdempotent`**: `stripUndefinedKernel` maps `undef -> absent`, preserves `val(id)` and `absent`, and is idempotent.
2. **`SpreadMergeMonoid`, `DefinedMergeMonoid`, and `SpreadAfterStripEqualsDefinedMerge`**: `spreadMerge` is a monoid with `AllAbsent` as two-sided identity, `definedMerge` is associative with `AllAbsent` as right identity on all inputs (and two-sided identity on normalized inputs without `undef` cells), and `{ ...defaults, ...stripUndefined(overrides) }` equals `definedMerge(defaults, overrides)` identically.
3. **`VariantFlatteningEquivalence`**: pre-merging nested configured `createPresenceComponentVariant` defaults into a single flat layer (starting from `AllAbsent`, even when variants pass explicit `undef` cells) produces identical parameters to nested wrapper closures across Root, `.In`, and `.Out`.
4. **`DestructuredInPreservesVariantDefaultsAndIsolates` and `DestructuredOutPreservesVariantDefaultsAndIsolates`**: idiomatic destructuring adapters combined with `stripUndefined` preserve all variant defaults on omitted props and isolate forbidden directional slots.
5. **`SingleAxisInMotionVariantPrecedence` and `SingleAxisOutMotionVariantPrecedence`**: under `createMotionComponentVariant(Variant.In, ...)` and `createMotionComponentVariant(Variant.Out, ...)`, single-axis timing (`duration`, `easing`, `delay`, mapped to `exit*` on `.Out`) and directional pose props obey strict priority `runtime > motionVariant > presenceDefaults` across omitted props and forwarded `undefined` values, with zero silent prop drops.
6. **`MotionVariantMatchesPresenceVariantIn` and `MotionVariantMatchesPresenceVariantOut`**: for canonical pointwise directional adapters, `createMotionComponentVariant(V.In, v)` agrees identically with `createPresenceComponentVariant(V, mapIn(v)).In`, and `createMotionComponentVariant(V.Out, v)` agrees identically with `createPresenceComponentVariant(V, mapOut(v)).Out` (where `.Out` `duration` maps to `exitDuration`).
7. **`DualAxisPR37215SilentDropCounterexample`**: formal counterexample showing that allowing both `duration` and `exitDuration` on `.Out` (as in `microsoft/fluentui#37215`) silently drops runtime `duration={300}` when a motion variant sets `exitDuration={500}`.
