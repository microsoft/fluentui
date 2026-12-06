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

## Directional Parameter Adapters and Custom Merging

For function-based presence components, `createPresenceComponent` accepts an optional second argument (`PresenceComponentOptions`) with three optional hooks:

- `mapInParams`: narrows the prop type of `.In` and maps `.In` runtime parameters into `MotionParams` before merging with variant defaults.
- `mapOutParams`: narrows the prop type of `.Out` and maps `.Out` runtime parameters into `MotionParams` before merging with variant defaults (for example, mapping `.Out`'s `duration`, `easing`, and `delay` onto `exitDuration`, `exitEasing`, and `exitDelay`).
- `mergeParams`: customizes how overriding parameters combine onto default parameters across `createPresenceComponentVariant` layers and runtime props (for example, replacing all axes of a coupled `(fromX, fromY)` pose atomically so overriding one axis resets omitted sibling axes to `'0px'`). Custom `mergeParams` functions must be associative.

Own keys with `undefined` values returned by `mapInParams` or `mapOutParams` are omitted automatically before merging, so idiomatic object destructuring never masks variant defaults:

```tsx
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

Variants created with `createPresenceComponentVariant` automatically inherit the directional prop contracts and flatten accumulated defaults using `mergeParams`. Components created without options keep the full `MotionParams` surface on `.In` and `.Out`.
