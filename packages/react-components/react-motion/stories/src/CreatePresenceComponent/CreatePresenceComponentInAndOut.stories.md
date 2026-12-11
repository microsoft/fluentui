Every presence component has two halves, the `enter` and `exit` motions, which can be played in isolation using the static `.In` and `.Out` methods.

For example, a presence called `MyFade` will contain `<MyFade.In>` and `<MyFade.Out>` motion components, which play the `enter` and `exit` as one-off motions:

```tsx
// Create the presence component

const MyFade = createPresenceComponent({
  enter: {
    keyframes: [{ opacity: 0 }, { opacity: 1 }],
    duration: 4000,
  },

  exit: {
    keyframes: [{ opacity: 1 }, { opacity: 0 }],
    duration: 2000,
  },
});
```

In the render, each of the 2 motions can be played separately:

```tsx
// plays the enter animation (4000 ms fade-in)
<MyFade.In>
  {/* Content */}
</MyFade.In>

// plays the exit animation (2000 ms fade-out)
<MyFade.Out>
  {/* Content */}
</MyFade.Out>
```

This can be useful when choreographing a series of motions, or mixing and matching the enter and exit animations from different presence components.

## Directional Parameter Adapters

For function-based presence components, `createPresenceComponent` accepts an optional second argument (`PresenceComponentOptions`) with two adapter hooks (`mapInParams` and `mapOutParams`). Each adapter is optional when its directional parameter type is assignable to `MotionParams` and required otherwise:

- `mapInParams`: narrows the prop type of `.In` and maps `.In` runtime parameters into `MotionParams` before merging with variant defaults.
- `mapOutParams`: narrows the prop type of `.Out` and maps `.Out` runtime parameters into `MotionParams` before merging with variant defaults (for example, mapping `.Out`'s `duration`, `easing`, and `delay` onto `exitDuration`, `exitEasing`, and `exitDelay`).

Own keys with `undefined` values returned by `mapInParams` or `mapOutParams` are omitted automatically before merging, so idiomatic object destructuring never masks variant defaults:

```tsx
const fadePresenceFn: PresenceMotionFn<FadeParams> = ({ ... }) => ({ ... });

const Fade = createPresenceComponent(fadePresenceFn, {
  mapInParams: ({ fromOpacity, duration, easing, delay }: FadeInParams) => ({
    fromOpacity,
    duration,
    easing,
    delay,
  }),
  mapOutParams: ({ toOpacity, duration, easing, delay }: FadeOutParams) => ({
    toOpacity,
    exitDuration: duration,
    exitEasing: easing,
    exitDelay: delay,
  }),
});
```

> **TypeScript inference note:** To narrow `.In` and `.Out` prop types, type the motion function (`PresenceMotionFn<FadeParams>`) and omit explicit type arguments on `createPresenceComponent(...)` so TypeScript infers `MotionParams`, `InParams`, and `OutParams` together, or pass all three explicit type arguments (`createPresenceComponent<FadeParams, FadeInParams, FadeOutParams>(...)`). When migrating an inline call like `createPresenceComponent<FadeParams>(({ ... }) => ...)`, do not keep only `<FadeParams>` when adding adapters: TypeScript defaults omitted directional type parameters to `FadeParams` instead of inferring them from `mapInParams` and `mapOutParams`, which leaves `.Out` accepting ignored `exitDuration` props.

Variants created with `createPresenceComponentVariant` automatically inherit the directional prop contracts and flatten accumulated defaults for configured presence components. Components created without options keep the full `MotionParams` surface on `.In` and `.Out`.
