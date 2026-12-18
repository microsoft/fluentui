# ADR 0001: Strict Directional Endpoints and Temporal Pose Naming

- **Status**: Accepted
- **Scope**: `@fluentui/react-motion`, `@fluentui/react-motion-components-preview`

## Context

Prior to this change, presence components in `@fluentui/react-motion-components-preview` used single-endpoint `out*` props (`outOpacity`, `outScale`, `outX`, `outY`, `outAngle`, `outRadius`, `outSize`), and motion atom helpers mixed directional names with presence-oriented parameter names (`fromX`/`fromY` vs. `outX`/`outY`). That model had three limitations:

1. **Asymmetric enter/exit trajectories could not be declared statically.** A toast or drawer could not enter from one side (`fromX="-24px"`) and exit to another (`toX="24px"`) in one configuration without dynamically swapping `out*` based on visibility or writing a custom `PresenceMotionFn`.
2. **Naming between presence components and motion atoms diverged.** Presence components paired `out*` with `in*` (while `Collapse` had only `outSize`), whereas general pose animations need explicit `from` and `to` endpoints rather than assuming enter and exit share a single `out*` value.
3. **Directional `.In` and `.Out` sub-components exposed irrelevant or ambiguous props.** Allowing both `from*` and `to*` (or `in*` and `exitDuration`) on `.In` and `.Out` forced callers to reason about whether `from*` meant "start of enter" or "start of this playback", and allowed silent no-op props such as `exitDuration` on `.In`.

## Decision

### 1. Adopt Temporal `from*` / `in*` / `to*` Naming on Presence Components

Replace `out*` with three temporal pose roles:

- `from*`: origin pose when entering (`enter` start).
- `in*`: settled pose while visible (`enter` end / `exit` start), root-only.
- `to*`: destination pose when exiting (`exit` end). When omitted on the root component, `to*` mirrors `from*` so symmetric transitions stay concise (`<Slide visible={open} fromY="20px">`).

`Collapse` uses `fromSize` and `toSize` without an `inSize` prop because its settled size is measured from the DOM (`scrollHeight` / `scrollWidth`).

### 2. Enforce Strict Directional `.In` and `.Out` Contracts via `mapInParams` and `mapOutParams`

Each preview presence component configures `createPresenceComponent(motion, { mapInParams, mapOutParams })` with explicit positive-`Pick` `*InParams` and `*OutParams` types and key-projecting runtime adapters:

- `.In` accepts only `from*` pose props and single-axis timing (`duration`, `easing`, `delay`, plus `sizeDuration`/`opacityDuration`/`staggerDelay` on `Collapse`), omitting `in*`, `to*`, and all `exit*` timing props. It animates `from*` -> default (or variant) `in*`.
- `.Out` accepts only `to*` pose props and single-axis timing (`duration`, `easing`, `delay`, plus `sizeDuration`/`opacityDuration`/`staggerDelay` on `Collapse`), omitting `in*`, `from*`, and all `exit*` timing props. Its `mapOutParams` adapter maps ordinary timing onto `exit*` timing before merging with variant defaults. It animates default (or variant) `in*` -> `to*`.
- `createPresenceComponentVariant` propagates `mapInParams` / `mapOutParams` and the `InParams` / `OutParams` type parameters so derived variants keep the exact same directional contracts.
- Components created without `mapInParams` / `mapOutParams` retain the full motion parameter surface on `.In` and `.Out` for backward compatibility.

### 3. Align Atom Helpers to `from`/`to` with Neutral-Boundary `*In`/`*Out` Pairs

General atom helpers (`fade`, `scale`, `slide`, `rotate`, `blur`) take explicit `from` and `to` poses plus required `duration`. Directional helpers (`*In` and `*Out`) lock one endpoint to the property's neutral value and forbid the opposite endpoint at the type level (`to?: never` on `*In`, `from?: never` on `*Out`), mirroring the strict directional contract of `.In` and `.Out` components.

## Alternatives Considered

### Dual-Endpoint `.In` and `.Out` (Allowing Both `from*` and `to*` on Both Sub-Components)

An earlier draft allowed authoring both `from*` and `to*` on `.In` and `.Out` so a one-way motion could specify an arbitrary source and destination. That design was rejected because:

- On `.Out`, `from*` changed meaning relative to the root component (on root, `from*` is the enter start; on `.Out`, `from*` would have meant the present pose).
- It broke symmetry with the directional atom helpers (`fadeIn` forbids `to`, `fadeOut` forbids `from`).
- Arbitrary two-point one-way animations that do not start or end at the present pose belong to general atom helpers (`fade({ from, to, duration })`) and `createMotionComponent`, not presence `.In`/`.Out`.

### Keeping `out*` and Adding Separate `exit*` Pose Props

Keeping `outScale` and adding `exitScale` would preserve old names but leave `out*` meaning "enter start" whenever `exit*` differed. Renaming to `from*` / `in*` / `to*` while `@fluentui/react-motion-components-preview` is in preview makes the temporal roles self-describing.

## Consequences

- **Positive**: Every prop on root, `.In`, `.Out`, and atom helpers has one unambiguous temporal meaning (`from*` = entering origin, `in*` = present pose, `to*` = exiting destination).
- **Positive**: Invalid combinations (`to*` or `exit*` timing on `.In`, `from*` or `exit*` timing on `.Out`, `in*` on either directional component) fail at compile time with clear TypeScript errors, including on derived variants, and key-projecting adapters prevent widened objects from leaking disallowed keys at runtime.
- **Positive**: `Slide` preserves pointwise variant composition while falling back cleanly to `'0px'` for an omitted sibling `to*` axis whenever any `to*` axis is explicitly provided.
- **Trade-off**: Removing `out*` props is a breaking change for preview consumers; internal Fluent UI consumers (`react-dialog`, `react-nav`, `react-calendar-compat`, `react-calendar-preview`) are updated in the same change set, and stable v9 motion slots (`Dialog.surfaceMotion`, `DialogSurface.backdropMotion`, `AccordionPanel.collapseMotion`, `Tree.collapseMotion`) preserve `@deprecated` `out*` slot params via package-owned compatibility wrappers.
- **Trade-off**: Callers that want a one-way animation between two non-neutral endpoints use `createMotionComponent` with the general pose atoms (`fade`, `scale`, `slide`, `rotate`, `blur`) or a variant with a custom `in*` pose.
