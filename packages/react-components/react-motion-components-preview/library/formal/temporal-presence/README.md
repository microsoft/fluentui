# `@fluentui/react-motion-components-preview` Formal Verification: Temporal Presence

This directory contains LemmaScript + Dafny proofs for the two non-trivial temporal presence resolution kernels in `@fluentui/react-motion-components-preview`:

1. **`slideEndpointKernels`** (`src/components/Slide/Slide.ts`): 2D translation endpoint resolution (`fromX`/`fromY`, `inX`/`inY`, `toX`/`toY`) and directional `.In`/`.Out` parameter projection (`15` verified obligations, `5/5` defect mutations rejected).
2. **`collapseTimingKernels`** (`src/components/Collapse/Collapse.ts`): 10-field timing default cascade, directional `.In`/`.Out` granular parameter mapping, `CollapseDelayed` preset precedence, and enter/exit stagger ordering (`12` verified obligations, `5/5` defect mutations rejected).

No LemmaScript or Dafny packages are added to Fluent UI's `package.json` or `yarn.lock`. Verification runs via Penner's pinned toolchain (`lemmascript@0.6.18` and `dafny 4.11.0`).

## Running verification

From `/workspaces/penner`:

```bash
node scripts/lemmascript-verifier.mjs \
  /workspaces/fluentui/packages/react-components/react-motion-components-preview/library/formal/temporal-presence/slideEndpointKernels.manifest.json \
  --mutations

node scripts/lemmascript-verifier.mjs \
  /workspaces/fluentui/packages/react-components/react-motion-components-preview/library/formal/temporal-presence/collapseTimingKernels.manifest.json \
  --mutations
```

To run the Jest differential correspondence tests from `/workspaces/fluentui`:

```bash
yarn nx run react-motion-components-preview:test --testPathPatterns="formal/temporal-presence/"
```

---

## 1. `slideEndpointKernels` (`15` verified, `0` errors, `5/5` defects rejected)

All 15 obligations verify with zero `assume`, `havoc`, `import`, or `{:axiom}` escapes, and every law with preconditions carries a parameterless non-vacuity witness:

- **`SymmetricExitWhenNeitherToAuthored`**: When neither `toX` nor `toY` is authored, exit resolves to `(fromX ?? 0, fromY ?? 0)`.
- **`NoCrossAxisFromLeakWhenToXAuthored` / `NoCrossAxisFromLeakWhenToYAuthored`**: Authoring either destination axis resets the omitted destination axis to `0` (`'0px'`) instead of leaking `fromX` or `fromY`.
- **`ExplicitZeroToCountsAsAuthored`**: Explicit `0` (`'0px'`) on either destination axis counts as authored and suppresses `from*` fallback on the other axis.
- **`BothToAuthoredExact`**: Authoring both `toX` and `toY` resolves directly to `(toX, toY)`.
- **`DirectionalInPreservesVariantInPoseAndIsolatesTo` / `DirectionalOutPreservesVariantInPoseAndMapsSingleAxis`**: `.In` and `.Out` preserve variant `(inX, inY)`, isolate opposite-direction endpoints, and map `.Out` single-axis timing onto `exit*` slots while ignoring caller-supplied `exit*` keys.
- **`MergeSlideParamsAssociative` / `MergeSlideParamsIdentity`**: Pointwise defined-override merge is associative with `EmptySlideParams()` as identity on canonical parameter records.

## 2. `collapseTimingKernels` (`12` verified, `0` errors, `5/5` defects rejected)

All 12 obligations verify with zero `assume`, `havoc`, `import`, or `{:axiom}` escapes, over exact mathematical `real` timing values:

- **`BaseCollapseSymmetry`**: On base `Collapse`, omitting `exit*` and granular overrides makes all enter/exit durations equal `duration`, base delays equal `delay`, and stagger delays equal `staggerDelay`.
- **`BaseCollapseExitSizeInheritsExitDuration`**: When `exitDuration` is authored and `exitSizeDuration`/`exitOpacityDuration` are omitted, both inherit `exitDuration` rather than enter `sizeDuration`.
- **`ZeroOverridesNotSwallowed`**: Explicit `0` on any timing or granular parameter overrides defaults and variant presets on both `.In` and `.Out`.
- **`CollapseDelayedGranularDefaultsSurviveBroadDuration` / `CollapseDelayedDirectionalGranularOverride`**: Broad `duration` leaves `CollapseDelayed`'s granular defaults (`200`/`400`/`200` enter, `200`/`400`/`400` exit) intact, while granular overrides on `.In` or `.Out` target only that direction's slots.
- **`DirectionalInIsolatesExitSlots` / `DirectionalOutMapsGranularToExitOnly`**: `.In` leaves all `exit*` defaults untouched; `.Out` maps single-axis `duration`/`delay`/`sizeDuration`/`opacityDuration`/`staggerDelay` onto `exit*` slots and strips caller-supplied `exit*` fields.
- **`EnterExitStaggerOrdering` / `NonNegativeDurationsAndDelaysPreserved`**: For all non-negative inputs, enter delays opacity behind size (`enterOpacityDelay >= enterSizeDelay`), exit delays size behind opacity (`exitSizeDelay >= exitOpacityDelay`), and every resolved atom duration and delay is non-negative.
