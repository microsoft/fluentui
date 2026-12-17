# Temporal Presence and Pose-Based Motion Atoms Specification

## Scope

This specification defines the public contract for:

1. Pose-based motion atoms in `@fluentui/react-motion-components-preview` (`fade`, `scale`, `slide`, `rotate`, `blur`, and their directional helpers `*In` / `*Out`).
2. Temporal presence components in `@fluentui/react-motion-components-preview` (`Fade`, `Scale`, `Slide`, `Rotate`, `Blur`, and `Collapse`, plus their timing variants).
3. Directional `.In` and `.Out` sub-components produced by `createPresenceComponent(motion, { mapInParams, mapOutParams })` and `createPresenceComponentVariant` in `@fluentui/react-motion`.

## 1. Pose-Based Motion Atoms

### General Helpers

The five general helpers are `fade`, `scale`, `slide`, `rotate`, and `blur`. Each returns an `AtomMotion` used inside `{ enter, exit }` presence definitions (`createPresenceComponent`) or directly with `createMotionComponent`.

| Helper   | Required Pose Params               | Optional Params                                                | Keyframe Property          |
| -------- | ---------------------------------- | -------------------------------------------------------------- | -------------------------- |
| `fade`   | `from: number`, `to: number`       | `easing`, `delay`                                              | `opacity` (`fill: 'both'`) |
| `scale`  | `from: number`, `to: number`       | `easing`, `delay`                                              | `scale`                    |
| `slide`  | `from: SlidePose`, `to: SlidePose` | `easing`, `delay`                                              | `translate`                |
| `rotate` | `from: number`, `to: number`       | `axis` (`'x' \| 'y' \| 'z'`, default `'z'`), `easing`, `delay` | `rotate`                   |
| `blur`   | `from: string`, `to: string`       | `easing`, `delay`                                              | `filter: blur(...)`        |

Common rules:

- `duration: number` is required on every atom helper.
- `easing` defaults to `motionTokens.curveLinear` (linear interpolation) and `delay` defaults to `0`.
- `SlidePose` requires at least one axis (`{ x: string; y?: string } | { x?: string; y: string }`). An omitted axis inside an authored `SlidePose` defaults to `'0px'`.
- `fade` sets `fill: 'both'` so the authored starting opacity holds during any delay (keeping default fade-ins hidden). `scale`, `slide`, `rotate`, and `blur` do not add opacity or `fill`.

### Directional Helpers (`*In` and `*Out`)

Each family exports a neutral-boundary pair:

- `*In` arrives at the property's neutral value and forbids `to` (`to?: never`).
- `*Out` departs from the property's neutral value and forbids `from` (`from?: never`).

| Family   | Neutral Value            | `*In` Outer Param (`from`) | `*Out` Outer Param (`to`) |
| -------- | ------------------------ | -------------------------- | ------------------------- |
| `fade`   | `1`                      | Optional, defaults to `0`  | Optional, defaults to `0` |
| `scale`  | `1`                      | Optional, defaults to `0`  | Optional, defaults to `0` |
| `slide`  | `{ x: '0px', y: '0px' }` | Required `SlidePose`       | Required `SlidePose`      |
| `rotate` | `0` (around `axis`)      | Required `number`          | Required `number`         |
| `blur`   | `'0px'`                  | Required `string`          | Required `string`         |

`fadeIn`/`fadeOut` and `scaleIn`/`scaleOut` default the outer endpoint to `0` because invisible (`0`) and collapsed (`0`) are universal origins. `slide`, `rotate`, and `blur` require an authored outer endpoint because no single offset, angle, or blur radius applies across all layouts.

## 2. Temporal Presence Components

Each presence component separates the three temporal poses of a visibility lifecycle:

- **`from*`**: pose at the start of enter.
- **`in*`**: pose while present (root-only; omitted on `Collapse` because its present size is measured from the DOM).
- **`to*`**: pose at the end of exit. When omitted on the root component, exit mirrors `from*`.

### Component Pose Table

| Component  | Pose Props                                   | Default `from*`  | Default `in*`    | Default `to*`    | Opacity Coupling                  |
| ---------- | -------------------------------------------- | ---------------- | ---------------- | ---------------- | --------------------------------- |
| `Fade`     | `fromOpacity`, `inOpacity`, `toOpacity`      | `0`              | `1`              | `fromOpacity`    | Primary property                  |
| `Scale`    | `fromScale`, `inScale`, `toScale`            | `0.9`            | `1`              | `fromScale`      | `animateOpacity` (default `true`) |
| `Slide`    | `fromX`, `fromY`, `inX`, `inY`, `toX`, `toY` | `'0px'`, `'0px'` | `'0px'`, `'0px'` | `fromX`, `fromY` | `animateOpacity` (default `true`) |
| `Rotate`   | `fromAngle`, `inAngle`, `toAngle`            | `-90`            | `0`              | `fromAngle`      | `animateOpacity` (default `true`) |
| `Blur`     | `fromRadius`, `inRadius`, `toRadius`         | `'10px'`         | `'0px'`          | `fromRadius`     | `animateOpacity` (default `true`) |
| `Collapse` | `fromSize`, `toSize`                         | `'0px'`          | Measured DOM     | `fromSize`       | `animateOpacity` (default `true`) |

### Multi-Axis Endpoint Fallback (`Slide`)

`Slide` merges variant defaults and runtime props pointwise, then resolves the exit target locally:

- If neither `toX` nor `toY` is defined after merging variant defaults and runtime props, exit mirrors `(fromX, fromY)`.
- If either `toX` or `toY` is defined, the exit pose uses explicit `to*` values and any omitted `to*` axis defaults to `'0px'` rather than mirroring `from*`.
- Pointwise variant composition is preserved: overriding `fromX` on a variant with `fromY` keeps the variant's `fromY`, and overriding `toX` on a variant with `toY` keeps the variant's `toY`.

### Shared Timing Parameters

`@fluentui/react-motion-components-preview` defines `PresenceDuration`, `PresenceEasing`, `PresenceDelay`, `BasePresenceParams`, and `PresenceDirectionalTiming` (re-exporting `MotionTiming` and `PresenceDirectionalTiming` from the package barrel):

- Enter timing: `duration`, `easing`, `delay`.
- Exit timing on root presence components: `exitDuration`, `exitEasing`, `exitDelay`.
  - `exitDelay` defaults to `delay` across all presence components.
  - `exitDuration` defaults to `duration` on `Fade`, `Slide`, `Rotate`, `Blur`, and `Collapse`, whereas `Scale` defaults `exitDuration` to `durationNormal` (`200 ms`) independently of its `durationGentle` (`250 ms`) enter default (and timing variants such as `ScaleSnappy` / `ScaleRelaxed` set distinct enter and exit durations).
  - `exitEasing` defaults to `easing` on `Fade` and `Collapse`, whereas `Scale`, `Slide`, `Rotate`, and `Blur` use asymmetric enter/exit easing curves (decelerate on enter, accelerate on exit).

## 3. Directional `.In` and `.Out` Contract

Each preview presence component configures `createPresenceComponent(motion, { mapInParams, mapOutParams })` with explicit positive-`Pick` `*InParams` and `*OutParams` types and key-projecting runtime adapters:

### `.In` (One-Way Enter)

- Accepts `from*` pose props, `duration`, `easing`, `delay` (`PresenceDirectionalTiming`), and component-specific enter controls (`animateOpacity`, `axis`, `orientation`, and on `Collapse`: `sizeDuration`, `opacityDuration`, `staggerDelay`).
- Omits `in*`, `to*`, and all `exit*` timing props (`exitDuration`, `exitEasing`, `exitDelay`, and on `Collapse`: `exitSizeDuration`, `exitOpacityDuration`, `exitStaggerDelay`).
- Projects only its allowed keys at runtime so widened objects carrying `in*`, `to*`, or `exit*` keys cannot leak into the presence function.
- Plays the component's `enter` motion once on mount, animating from the resolved `from*` pose to the component's default present pose (or the variant's `in*` pose).

### `.Out` (One-Way Exit)

- Accepts `to*` pose props, single-axis timing (`duration`, `easing`, `delay` via `PresenceDirectionalTiming`), and component-specific exit controls (`animateOpacity`, `axis`, `orientation`, and on `Collapse`: `sizeDuration`, `opacityDuration`, `staggerDelay`).
- Omits `in*`, `from*`, and all `exit*` timing props (`exitDuration`, `exitEasing`, `exitDelay`, and on `Collapse`: `exitSizeDuration`, `exitOpacityDuration`, `exitStaggerDelay`).
- Maps explicit `duration`, `easing`, and `delay` (including `0`) onto `exitDuration`, `exitEasing`, and `exitDelay` before merging with variant defaults, and on `Collapse.Out` maps explicit `sizeDuration`, `opacityDuration`, and `staggerDelay` onto `exitSizeDuration`, `exitOpacityDuration`, and `exitStaggerDelay`.
- Projects only its allowed keys at runtime so widened objects carrying `from*`, `in*`, or `exit*` keys cannot override the mapped single-axis props or variant defaults.
- On variants that bind granular timing defaults (for example `CollapseDelayed`, which binds `exitSizeDuration` and `exitOpacityDuration`), broad `duration` does not override those granular defaults; pass directional `sizeDuration`, `opacityDuration`, or `staggerDelay` on `CollapseDelayed.Out`.
- Plays the component's `exit` motion once on mount, animating from the component's default present pose (or the variant's `in*` pose) to the resolved `to*` pose.
- Finishing `.Out` does not unmount its child; use the root presence component with `visible` and `unmountOnExit` for visibility-controlled mounting.

### Variants and `replayKey`

- `createPresenceComponentVariant` preserves the parent component's `mapInParams` and `mapOutParams` adapters and the exact `InParams` / `OutParams` type parameters.
- `createMotionComponentVariant` on `.In` or `.Out` composes directional defaults with `runtime > motionVariant > presenceDefaults` precedence.
- A variant that sets a custom `in*` default (for example `inAngle: 15`) applies that present pose as the destination of `Variant.In` and the origin of `Variant.Out`.
- Changing `replayKey` on `.In` or `.Out` replays the mounted animation without remounting the child DOM.
