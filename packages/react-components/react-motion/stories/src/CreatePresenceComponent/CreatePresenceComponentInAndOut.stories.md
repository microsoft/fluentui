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

## Authored Endpoints with `poseProps`

For function-based presence components, `createPresenceComponent` accepts an optional second argument with `poseProps` to declare temporal pose parameters (`from`, optional `in`, and `to`):

```tsx
const Slide = createPresenceComponent(slideMotion, {
  poseProps: [
    [
      { from: 'fromX', in: 'inX', to: 'toX', neutral: '0px' },
      { from: 'fromY', in: 'inY', to: 'toY', neutral: '0px' },
    ],
  ],
});
```

When non-empty `poseProps` is provided as a literal or `as const` readonly tuple (rather than a mutable tuple or widened `PresenceComponentOptions<Params>` array, which preserves the full compile-time surface), `.In` and `.Out` expose directional prop contracts:

- `.In` accepts `from*` pose props and enter timing (`duration`, `easing`, `delay`), and omits (and strips at runtime) mapped `in*`/`to*` props plus exit timing keys (`exitDuration`, `exitEasing`, `exitDelay`). Non-empty `poseProps` therefore requires `exitDuration`, `exitEasing`, and `exitDelay` not to be required or shadowed by an overlapping index signature in any union branch.
- `.Out` accepts `to*` pose props and timing (`duration`/`exitDuration`, `easing`/`exitEasing`, `delay`/`exitDelay`), and omits (and strips at runtime) mapped `in*` and `from*` props.
- Passing `{ poseProps: [] }` keeps `.In` and `.Out` at the full motion parameter surface (without stripping `exit*` keys on `.In`) while still opting `.Out` into ordinary-to-exit timing forwarding.
- The root presence component accepts all declared `from*`, `in*`, and `to*` props.

Each entry in `poseProps` is either a single mapping object `{ from, in?, to }` for a scalar pose (omitting `in` when the settled pose is measured from the DOM) or a non-empty nested array of mappings for coupled axes of one multi-axis pose. Inside a multi-axis group, an optional `neutral` value fills omitted sibling axes whenever any axis in that group is authored, without affecting independent poses in other groups. Neutral fill runs before variant defaults merge, so authoring one axis on a variant (for example `<SlideVariant.In fromX="24px">` when `SlideVariant` defaults `fromY`) resets the omitted sibling axis to `neutral` rather than combining them diagonally. Each `from`, `in`, and `to` entry must be a single literal key that is distinct, explicit optional non-`any` in every union branch (not shadowed by an overlapping index signature), disjoint from root presence controls (`PresenceComponentProps`, `'onExit'`), `'element'`, `'key'`, `'ref'`, `'__source'`, `'__self'`, `'replayKey'`, `'__proto__'`, symbol keys, and timing keys (`BasePresenceParams`), and shares a value type; coupled pose groups assume disjoint keys across groups and endpoint roles (`from`, `in`, `to`). Without `poseProps`, `.In` and `.Out` keep the full motion parameter surface. A fixed definition such as `MyFade` above has no configurable motion parameters.

When typing custom motion parameters alongside `poseProps`, annotate the motion function (for example with `PresenceMotionFn<Params>` or an inline parameter type) instead of passing a single explicit `<Params>` type argument to `createPresenceComponent`, so TypeScript can infer the mapped keys for `.In` and `.Out`:

```tsx
const slideMotion: PresenceMotionFn<SlideParams> = ({ fromX = '0px', inX = '0px', toX = fromX }) => ({
  // ...
});

const Slide = createPresenceComponent(slideMotion, {
  poseProps: [{ from: 'fromX', in: 'inX', to: 'toX' }],
});
```

## Timing and Replay

Function-based directional components accept their motion function's timing props. When `options.poseProps` is provided (including `{ poseProps: [] }` as a timing-only opt-in, which preserves `.In`'s full prop surface), `.Out` copies explicit ordinary timing (`duration`, `easing`, `delay`) to its omitted or `undefined` exit-prefixed counterpart (`exitDuration`, `exitEasing`, `exitDelay`) before variant defaults are merged. This forwarding is checked at compile time against `MotionParams`: whenever any branch declares an `exit*` key (whose type is not `any` or `unknown`), every union branch must declare both that `exit*` key and a compatible ordinary timing counterpart (`duration`, `easing`, `delay`), as with `BasePresenceParams`. An explicit defined `exitDuration`, `exitEasing`, or `exitDelay` takes precedence over its ordinary counterpart on `.Out`. Variants merge defaults via `{ ...variantParams, ...runtimeParams }`, so omitting a prop inherits the variant default while passing an explicit `undefined` overrides it unless `.Out` timing forwarding fills `exit*` from a defined ordinary timing prop. Presence components created without `poseProps` keep their existing `.Out` timing behavior unchanged. Variants created with `createPresenceComponentVariant` retain the `poseProps` mapping, directional prop contracts, and `.Out` timing forwarding.

Change `replayKey` to replay a one-way motion without remounting the child:

```tsx
<MyFade.In replayKey={animationVersion}>
  <Content />
</MyFade.In>
```

`replayKey` reuses the existing animation. It does not rebuild keyframes from changed motion parameters; use a new React `key` to remount with new parameters.

Completing `.Out` does not unmount the child. Use a root presence component with `visible` and `unmountOnExit` for visibility-controlled mounting.
