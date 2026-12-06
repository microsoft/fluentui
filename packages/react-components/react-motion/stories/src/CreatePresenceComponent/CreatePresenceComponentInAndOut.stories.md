Every presence component has two halves, the `enter` and `exit` motions, which can be played in isolation using the `.In` and `.Out` components. The root component remains visible-controlled presence; the directional components play once on mount and do not take a `visible` prop.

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

## Authored Endpoints with `poseProps` and `directionalPairs`

For function-based presence components, `createPresenceComponent` accepts an optional second argument with `poseProps` (to declare temporal pose parameters: `from`, optional `in`, and `to`) and `directionalPairs` (to declare `[enterOrSharedKey, exitKey]` pairs such as `BASE_PRESENCE_TIMING_PAIRS`):

```tsx
const Slide = createPresenceComponent(slideMotion, {
  poseProps: [
    [
      { from: 'fromX', in: 'inX', to: 'toX', neutral: '0px' },
      { from: 'fromY', in: 'inY', to: 'toY', neutral: '0px' },
    ],
  ],
  directionalPairs: BASE_PRESENCE_TIMING_PAIRS,
});
```

When `poseProps` and/or `directionalPairs` are provided as static tuples (inline literals or `as const`; widened `PresenceComponentOptions<Params>` arrays preserve the full compile-time surface), `.In` and `.Out` expose directional prop contracts:

- `.In` accepts `from*` pose props and enter/shared keys, and omits (and strips at runtime) mapped `in*`/`to*` pose props plus the exit key (second element) of each `directionalPairs` entry.
- `.Out` accepts `to*` pose props and both keys of each `directionalPairs` entry, and omits (and strips at runtime) mapped `in*` and `from*` pose props.
- The root presence component accepts all declared `from*`, `in*`, `to*`, and paired props.

Each entry in `poseProps` is either a single mapping object `{ from, in?, to }` for a scalar pose (omitting `in` when the settled pose is measured from the DOM) or a non-empty nested array of mappings for coupled axes of one multi-axis pose. Inside a multi-axis group, an optional `neutral` value fills omitted sibling axes whenever any axis in that group is authored, without affecting independent poses in other groups. Neutral fill runs before variant defaults merge, so authoring one axis on a variant (for example `<SlideVariant.In fromX="24px">` when `SlideVariant` defaults `fromY`) resets the omitted sibling axis to `neutral` rather than combining them diagonally. Each `from`, `in`, and `to` entry must be a distinct, explicit optional string key in every union branch (not shadowed by an overlapping index signature), disjoint from root presence controls (`PresenceComponentProps`, `'onExit'`), `'element'`, `'key'`, `'ref'`, `'__source'`, `'__self'`, `'replayKey'`, `'__proto__'`, symbol keys, and any key declared in `directionalPairs`, and share a value type; coupled pose groups assume disjoint keys across groups and endpoint roles (`from`, `in`, `to`). Without `poseProps` or `directionalPairs`, `.In` and `.Out` keep the full motion parameter surface. A fixed definition such as `MyFade` above has no configurable motion parameters.

When typing custom motion parameters alongside `poseProps` or `directionalPairs`, annotate the motion function (for example with `PresenceMotionFn<Params>` or an inline parameter type) instead of passing a single explicit `<Params>` type argument to `createPresenceComponent`, so TypeScript can infer the mapped keys for `.In` and `.Out`:

```tsx
const slideMotion: PresenceMotionFn<SlideParams> = ({ fromX = '0px', inX = '0px', toX = fromX }) => ({
  // ...
});

const Slide = createPresenceComponent(slideMotion, {
  poseProps: [{ from: 'fromX', in: 'inX', to: 'toX' }],
  directionalPairs: BASE_PRESENCE_TIMING_PAIRS,
});
```

## Timing and Replay

Function-based directional components accept their motion function's timing props. Pass `directionalPairs: BASE_PRESENCE_TIMING_PAIRS` (or custom `[sourceKey, exitKey]` pairs, for example `[...BASE_PRESENCE_TIMING_PAIRS, ['sizeDuration', 'exitSizeDuration']]`) in the options object to wire enter/exit parameter pairs:

- On `.In`, each pair's exit key is omitted from the prop type and stripped at runtime.
- On `.Out`, any own defined source key is copied onto its omitted or `undefined` exit key before variant defaults are merged.

Each pair is checked at compile time against `MotionParams`: the source key must be an explicit string key in every union branch, the exit key must be a distinct explicit optional string key in every union branch (not shadowed by an overlapping index signature), and the source value type must be assignable to the exit value type in every union branch. An explicit defined exit key takes precedence over its source counterpart on `.Out`. Variants merge defaults via `{ ...variantParams, ...runtimeParams }`, so omitting a prop inherits the variant default while passing an explicit `undefined` overrides it unless `.Out` pair forwarding fills the exit key from a defined source prop. Presence components created without `directionalPairs` keep their existing `.In` and `.Out` timing behavior unchanged. Variants created with `createPresenceComponentVariant` retain `poseProps`, `directionalPairs`, directional prop contracts, and `.Out` fallback forwarding.

Change `replayKey` to replay a one-way motion without remounting the child:

```tsx
<MyFade.In replayKey={animationVersion}>
  <Content />
</MyFade.In>
```

`replayKey` reuses the existing animation. It does not rebuild keyframes from changed motion parameters; use a new React `key` to remount with new parameters.

Completing `.Out` does not unmount the child. Use a root presence component with `visible` and `unmountOnExit` for visibility-controlled mounting.
