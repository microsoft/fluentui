'use client';

import { useEventCallback, useFirstMount, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import * as React from 'react';

import { PresenceGroupChildContext } from '../contexts/PresenceGroupChildContext';
import { useAnimateAtoms } from '../hooks/useAnimateAtoms';
import { useMotionImperativeRef } from '../hooks/useMotionImperativeRef';
import { useMountedState } from '../hooks/useMountedState';
import { useIsReducedMotion } from '../hooks/useIsReducedMotion';
import { useChildElement } from '../utils/useChildElement';
import type {
  MotionParam,
  PresenceMotion,
  MotionImperativeRef,
  PresenceMotionFn,
  PresenceDirection,
  AnimationHandle,
} from '../types';
import { useMotionBehaviourContext } from '../contexts/MotionBehaviourContext';
import type { MotionComponent } from './createMotionComponent';
import { createMotionComponent } from './createMotionComponent';
import { applyCoupledPoseNeutrals, applyDirectionalPairFallbacks, omitMotionParams } from './presenceParams';
import type { CoupledPoseEntry, StoredDirectionalPair } from './presenceParams';

/**
 * A private symbol to store the motion definition on the component for variants.
 *
 * @internal
 */
export const PRESENCE_MOTION_DEFINITION = Symbol('PRESENCE_MOTION_DEFINITION');

/**
 * Retains directional options on the component so variants can reuse directional normalization.
 *
 * @internal
 */
export const PRESENCE_COMPONENT_OPTIONS = Symbol('PRESENCE_COMPONENT_OPTIONS');

type ReservedPresenceKeys =
  | keyof PresenceComponentProps
  | 'element'
  | 'key'
  | 'ref'
  | '__source'
  | '__self'
  | 'replayKey'
  | 'onExit'
  | '__proto__';

/**
 * Selects explicitly declared property keys of a branch, excluding index signatures
 * (`string`, `number`, `symbol`, and template-literal index patterns).
 */
type ExplicitKeys<Branch> = keyof {
  [Key in keyof Branch as {} extends Record<Key, 1> ? never : Key]: 1;
};

/**
 * Selects explicitly declared optional property keys of a branch, excluding index signatures
 * (`string`, `number`, `symbol`, and template-literal index patterns).
 */
type ExplicitOptionalKeys<Branch> = keyof {
  [Key in keyof Branch as {} extends Record<Key, 1> ? never : {} extends Pick<Branch, Key> ? Key : never]: 1;
};

/**
 * Collects keys (including index-signature domains) that are non-explicit in at least
 * one union branch of `MotionParams`.
 */
type NonExplicitInSomeBranch<MotionParams> = MotionParams extends unknown
  ? Exclude<keyof MotionParams, ExplicitKeys<MotionParams>>
  : never;

/**
 * Collects keys (including index-signature domains) that are required or non-explicit in at least
 * one union branch of `MotionParams`.
 */
type RequiredInSomeBranch<MotionParams> = MotionParams extends unknown
  ? Exclude<keyof MotionParams, ExplicitOptionalKeys<MotionParams>>
  : never;

/**
 * Selects explicitly declared string keys that exist in every union branch of `MotionParams`,
 * excluding reserved presence/React keys.
 */
type ExplicitMotionParamKeys<MotionParams> = Exclude<
  Extract<keyof MotionParams, string>,
  NonExplicitInSomeBranch<MotionParams> | ReservedPresenceKeys
>;

/**
 * Selects explicitly declared string keys that are optional in every union branch of `MotionParams`.
 * Directional `.In` and `.Out` components omit opposite/paired props at runtime, so only
 * these keys can safely be omitted or stripped.
 */
type OptionalMotionParamKeys<MotionParams> = Exclude<
  Extract<keyof MotionParams, string>,
  RequiredInSomeBranch<MotionParams>
>;

/**
 * Selects optional motion parameter keys eligible for directional mapping (`poseProps` and
 * `directionalPairs` exit targets), excluding root presence controls (`PresenceComponentProps`
 * and `onExit`), `replayKey`, `'element'`, React-reserved keys, and `'__proto__'`.
 */
type PoseCandidateKeys<MotionParams> = Exclude<OptionalMotionParamKeys<MotionParams>, ReservedPresenceKeys>;

/**
 * Evaluates to `true` if `Anchor` and `Key` have non-identical defined value types in any union branch.
 */
type IncompatibleInSomeBranch<
  MotionParams,
  Anchor extends keyof MotionParams,
  Key extends keyof MotionParams,
> = MotionParams extends unknown
  ? [NonNullable<MotionParams[Anchor]>] extends [NonNullable<MotionParams[Key]>]
    ? [NonNullable<MotionParams[Key]>] extends [NonNullable<MotionParams[Anchor]>]
      ? never
      : true
    : true
  : never;

/**
 * Selects optional non-timing props (other than the anchor prop itself) whose defined value types are assignable
 * in both directions with the anchor prop in every union branch.
 *
 * @example
 * ```ts
 * type Params = {
 *   fromScale?: number;
 *   inScale?: number;
 *   toScale?: number;
 *   fromX?: string;
 *   limitedScale?: 0 | 1;
 * };
 * type ScaleKeys = CompatiblePoseKeys<Params, 'fromScale'>;
 * // 'inScale' | 'toScale'
 * // fromScale is excluded; fromX has a different value type; limitedScale cannot accept every number.
 * ```
 */
type CompatiblePoseKeys<MotionParams, Anchor extends PoseCandidateKeys<MotionParams>> = Exclude<
  {
    [Key in PoseCandidateKeys<MotionParams>]: [IncompatibleInSomeBranch<MotionParams, Anchor, Key>] extends [never]
      ? Key
      : never;
  }[PoseCandidateKeys<MotionParams>],
  Anchor
>;

/**
 * Intersects defined property value types across union branches so a coupled `neutral` value
 * written at runtime is assignable in every branch.
 */
type SharedNeutral<MotionParams, Key extends keyof MotionParams> = (
  MotionParams extends unknown ? (value: NonNullable<MotionParams[Key]>) => void : never
) extends (value: infer Value) => void
  ? Value & MotionParams[Key]
  : never;

type PosePropMapping<MotionParams extends Record<string, MotionParam>, AllowNeutral extends boolean> = {
  [From in PoseCandidateKeys<MotionParams>]: {
    [To in CompatiblePoseKeys<MotionParams, From>]: {
      from: From;
      in?: Exclude<CompatiblePoseKeys<MotionParams, From>, To>;
      to: To;
    } & (AllowNeutral extends true
      ? {
          /** Value for omitted sibling axes when any axis in this pose group is authored. */
          neutral?: SharedNeutral<MotionParams, From>;
        }
      : { neutral?: never });
  }[CompatiblePoseKeys<MotionParams, From>];
}[PoseCandidateKeys<MotionParams>];

type StoredPoseProp = { from: PropertyKey; in?: PropertyKey; to: PropertyKey; neutral?: MotionParam };

/**
 * Evaluates to `true` if `Src`'s defined value type is not assignable to `Dst`'s defined value type
 * in at least one union branch of `MotionParams`.
 */
type IncompatiblePairInSomeBranch<
  MotionParams,
  Src extends keyof MotionParams,
  Dst extends keyof MotionParams,
> = MotionParams extends unknown
  ? [NonNullable<MotionParams[Src]>] extends [NonNullable<MotionParams[Dst]>]
    ? never
    : true
  : never;

/**
 * Selects optional non-reserved target keys (other than `Src`) that can accept `Src`'s defined value
 * type in every union branch.
 */
type CompatibleDirectionalTargetKeys<MotionParams, Src extends ExplicitMotionParamKeys<MotionParams>> = Exclude<
  {
    [Dst in PoseCandidateKeys<MotionParams>]: [IncompatiblePairInSomeBranch<MotionParams, Src, Dst>] extends [never]
      ? Dst
      : never;
  }[PoseCandidateKeys<MotionParams>],
  Src
>;

type DirectionalPairEntry<MotionParams extends Record<string, MotionParam>> = {
  [Src in ExplicitMotionParamKeys<MotionParams>]: {
    [Dst in CompatibleDirectionalTargetKeys<MotionParams, Src>]: readonly [Src, Dst];
  }[CompatibleDirectionalTargetKeys<MotionParams, Src>];
}[ExplicitMotionParamKeys<MotionParams>];

type PosePropEntry<MotionParams extends Record<string, MotionParam>> =
  | PosePropMapping<MotionParams, false>
  | readonly [PosePropMapping<MotionParams, true>, ...PosePropMapping<MotionParams, true>[]];

type PoseItem<Entry> = Entry extends readonly (infer Item)[] ? Item : Entry;

type PoseRoleKey<Item, Role extends 'from' | 'in' | 'to'> = Role extends unknown
  ? Item extends { readonly [K in Role]: infer Key extends PropertyKey }
    ? Key
    : never
  : never;

type DirectionalPairKey<Pair, Index extends 0 | 1> = Pair extends readonly [infer Src, infer Dst]
  ? Index extends 0
    ? Src
    : Dst
  : never;

type PoseAllKeys<PoseProps extends readonly unknown[]> = number extends PoseProps['length']
  ? never
  : PoseRoleKey<PoseItem<PoseProps[number]>, 'from' | 'in' | 'to'>;

type DirectionalPairAllKeys<DirectionalPairs extends readonly unknown[]> = number extends DirectionalPairs['length']
  ? never
  : DirectionalPairKey<DirectionalPairs[number], 0 | 1>;

type HasPoseAndPairOverlap<PoseProps extends readonly unknown[], DirectionalPairs extends readonly unknown[]> = [
  Extract<PoseAllKeys<PoseProps>, DirectionalPairAllKeys<DirectionalPairs>>,
] extends [never]
  ? false
  : true;

/**
 * Configures directional `.In` and `.Out` parameter narrowing and fallback forwarding for
 * `createPresenceComponent`.
 *
 * - **`poseProps`**: Maps temporal endpoint props (`from`, optional `in`, and `to`). Use a single mapping object for
 *   a scalar pose (such as opacity, scale, or DOM-measured size without an `in` prop), or a nested array of mappings
 *   for coupled axes of one multi-axis pose (such as X and Y translation) where `neutral` fills omitted sibling axes
 *   within that group only. Authoring any axis of a coupled endpoint resets omitted sibling axes to `neutral` before
 *   variant defaults merge (so overriding `fromX` on a variant with a `fromY` default resets `fromY` to `neutral`
 *   rather than combining them diagonally). When supplied as a static tuple (inline literal or `as const`), `.In`
 *   omits and strips at runtime mapped `in*` and `to*` props, and `.Out` omits and strips mapped `in*` and `from*`
 *   props. Coupled pose groups assume disjoint keys across groups and endpoint roles (`from`, `in`, `to`).
 * - **`directionalPairs`**: Declares `[source, exit]` parameter pairs (for example `BASE_PRESENCE_TIMING_PAIRS` for
 *   `duration`/`exitDuration`, `easing`/`exitEasing`, and `delay`/`exitDelay`). When supplied as a static tuple, `.In`
 *   omits and strips at runtime each `exit` key, while `.Out` retains both keys and copies an own, defined `source`
 *   value onto an absent or `undefined` `exit` key before variant defaults merge. Each `source` key must be assignable
 *   to its `exit` key in every union branch, each `exit` key must be explicitly optional in every branch, and pair
 *   keys must be disjoint from `poseProps` keys.
 *
 * Mapped keys cannot use root presence controls (`PresenceComponentProps`, `'onExit'`), `'element'`, `'replayKey'`,
 * React-reserved keys, or `'__proto__'`.
 *
 * @example
 * ```ts
 * type Params = BasePresenceParams & {
 *   fromScale?: number;
 *   inScale?: number;
 *   toScale?: number;
 *   fromX?: string;
 *   inX?: string;
 *   toX?: string;
 *   fromY?: string;
 *   inY?: string;
 *   toY?: string;
 * };
 * const options = {
 *   poseProps: [
 *     { from: 'fromScale', in: 'inScale', to: 'toScale' },
 *     [
 *       { from: 'fromX', in: 'inX', to: 'toX', neutral: '0px' },
 *       { from: 'fromY', in: 'inY', to: 'toY', neutral: '0px' },
 *     ],
 *   ],
 *   directionalPairs: BASE_PRESENCE_TIMING_PAIRS,
 * } as const satisfies PresenceComponentOptions<Params>;
 * // Authoring fromX without fromY fills fromY = '0px' without affecting fromScale.
 * ```
 */
export type PresenceComponentOptions<
  MotionParams extends Record<string, MotionParam>,
  PoseProps extends readonly PosePropEntry<MotionParams>[] = readonly PosePropEntry<MotionParams>[],
  DirectionalPairs extends readonly DirectionalPairEntry<MotionParams>[] = readonly DirectionalPairEntry<MotionParams>[],
> = {
  /** One entry per independent pose: a scalar mapping or a coupled multi-axis group. */
  poseProps?: PoseProps;

  /**
   * Enter/exit parameter pairs (`[source, exit]`) whose `exit` key is omitted on `.In` and
   * defaulted from `source` on `.Out` before variant defaults merge.
   */
  directionalPairs?: DirectionalPairs;
} & (HasPoseAndPairOverlap<PoseProps, DirectionalPairs> extends true
  ? {
      /** `directionalPairs` keys must be disjoint from `poseProps` keys. */
      directionalPairs: never;
    }
  : {});

type PresenceInOmit<
  MotionParams extends Record<string, MotionParam>,
  PoseProps extends readonly unknown[],
  DirectionalPairs extends readonly unknown[],
> =
  | (number extends PoseProps['length']
      ? never
      : Extract<PoseRoleKey<PoseItem<PoseProps[number]>, 'to' | 'in'>, OptionalMotionParamKeys<MotionParams>>)
  | (number extends DirectionalPairs['length']
      ? never
      : Extract<DirectionalPairKey<DirectionalPairs[number], 1>, OptionalMotionParamKeys<MotionParams>>);

type PresenceOutOmit<
  MotionParams extends Record<string, MotionParam>,
  PoseProps extends readonly unknown[],
> = number extends PoseProps['length']
  ? never
  : Extract<PoseRoleKey<PoseItem<PoseProps[number]>, 'from' | 'in'>, OptionalMotionParamKeys<MotionParams>>;

export type PresenceComponentProps = {
  /**
   * By default, the child component won't execute the "enter" motion when it initially mounts, regardless of the value
   * of "visible". If you desire this behavior, ensure both "appear" and "visible" are set to "true".
   */
  appear?: boolean;

  /** A React element that will be cloned and will have motion effects applied to it. */
  children: JSXElement;

  /** Provides imperative controls for the animation. */
  imperativeRef?: React.Ref<MotionImperativeRef | undefined>;

  /**
   * Callback that is called when the whole motion finishes.
   *
   * A motion definition can contain multiple animations and therefore multiple "finish" events. The callback is
   * triggered once all animations have finished with "null" instead of an event object to avoid ambiguity.
   */
  // eslint-disable-next-line @nx/workspace-consistent-callback-type -- EventHandler<T> does not support "null"
  onMotionFinish?: (ev: null, data: { direction: PresenceDirection }) => void;

  /**
   * Callback that is called when the whole motion is cancelled. When a motion is cancelled it does not
   * emit a finish event but a specific cancel event
   *
   * A motion definition can contain multiple animations and therefore multiple "finish" events. The callback is
   * triggered once all animations have finished with "null" instead of an event object to avoid ambiguity.
   */
  // eslint-disable-next-line @nx/workspace-consistent-callback-type -- EventHandler<T> does not support "null"
  onMotionCancel?: (ev: null, data: { direction: PresenceDirection }) => void;

  /**
   * Callback that is called when the whole motion starts.
   *
   * A motion definition can contain multiple animations and therefore multiple "start" events. The callback is
   * triggered when the first animation is started. There is no official "start" event with the Web Animations API.
   * so the callback is triggered with "null".
   */
  // eslint-disable-next-line @nx/workspace-consistent-callback-type -- EventHandler<T> does not support "null"
  onMotionStart?: (ev: null, data: { direction: PresenceDirection }) => void;

  /** Defines whether a component is visible; triggers the "enter" or "exit" motions. */
  visible?: boolean;

  /**
   * By default, the child component remains mounted after it reaches the "finished" state. Set "unmountOnExit" if
   * you prefer to unmount the component after it finishes exiting.
   */
  unmountOnExit?: boolean;
};

type DirectionalMotionParams<MotionParams extends Record<string, MotionParam>, OmitKeys extends PropertyKey> = [
  OmitKeys,
] extends [never]
  ? MotionParams
  : { [Key in keyof MotionParams as Key extends OmitKeys ? never : Key]: MotionParams[Key] };

export type PresenceComponent<
  MotionParams extends Record<string, MotionParam> = {},
  InOmit extends PropertyKey = never,
  OutOmit extends PropertyKey = never,
> = React.FC<PresenceComponentProps & MotionParams> & {
  (props: PresenceComponentProps & MotionParams): JSXElement | null;
  [PRESENCE_MOTION_DEFINITION]: PresenceMotionFn<MotionParams>;
  [PRESENCE_COMPONENT_OPTIONS]?: {
    poseProps?: readonly (StoredPoseProp | readonly StoredPoseProp[])[];
    directionalPairs?: readonly StoredDirectionalPair[];
  };
  In: MotionComponent<DirectionalMotionParams<MotionParams, InOmit>>;
  Out: MotionComponent<DirectionalMotionParams<MotionParams, OutOmit>>;
};

/**
 * Snapshots a pose mapping object by reading its known keys explicitly (so both own properties and prototype getters
 * are captured once, and post-call mutation of caller objects cannot alter runtime stripping or variant metadata).
 */
function snapshotPosePropItem(item: StoredPoseProp): StoredPoseProp {
  return {
    from: item.from,
    to: item.to,
    ...(item.in !== undefined ? { in: item.in } : {}),
    ...('neutral' in item ? { neutral: item.neutral } : {}),
  };
}

/**
 * Snapshots a `[source, exit]` directional pair tuple so post-call mutation of caller arrays cannot alter
 * runtime stripping, `.Out` fallback forwarding, or variant metadata.
 */
function snapshotDirectionalPair(pair: StoredDirectionalPair): StoredDirectionalPair {
  return [pair[0], pair[1]];
}

const INTERRUPTABLE_MOTION_SYMBOL = Symbol.for('interruptablePresence');

/**
 * Creates a presence component with directional `.In` and `.Out` motion components.
 */
export function createPresenceComponent<MotionParams extends Record<string, MotionParam> = {}>(
  value: PresenceMotion | PresenceMotionFn<MotionParams>,
): PresenceComponent<MotionParams>;
/**
 * Creates a presence component with directional `.In` and `.Out` motion components configured with
 * `poseProps` and/or `directionalPairs`.
 *
 * Annotate `MotionParams` on `value` (for example with `PresenceMotionFn<Params>` or an inline parameter type)
 * instead of supplying a single explicit `<Params>` type argument, so TypeScript can infer the exact `poseProps`
 * and `directionalPairs` tuples and directional omissions. Mapped pose props and `directionalPairs` exit keys must
 * be optional on `MotionParams` because `.In` and `.Out` omit them at runtime.
 */
export function createPresenceComponent<
  MotionParams extends Record<string, MotionParam> = {},
  const PoseProps extends readonly PosePropEntry<MotionParams>[] = readonly [],
  const DirectionalPairs extends readonly DirectionalPairEntry<MotionParams>[] = readonly [],
>(
  value: PresenceMotion | PresenceMotionFn<MotionParams>,
  options: PresenceComponentOptions<MotionParams, PoseProps, DirectionalPairs>,
): PresenceComponent<
  MotionParams,
  PresenceInOmit<MotionParams, PoseProps, DirectionalPairs>,
  PresenceOutOmit<MotionParams, PoseProps>
>;
export function createPresenceComponent<
  MotionParams extends Record<string, MotionParam> = {},
  const PoseProps extends readonly PosePropEntry<MotionParams>[] = readonly [],
  const DirectionalPairs extends readonly DirectionalPairEntry<MotionParams>[] = readonly [],
>(
  value: PresenceMotion | PresenceMotionFn<MotionParams>,
  options?: PresenceComponentOptions<MotionParams, PoseProps, DirectionalPairs>,
): PresenceComponent<
  MotionParams,
  PresenceInOmit<MotionParams, PoseProps, DirectionalPairs>,
  PresenceOutOmit<MotionParams, PoseProps>
> {
  const rawPoseProps = options?.poseProps as readonly (StoredPoseProp | readonly StoredPoseProp[])[] | undefined;
  const rawDirectionalPairs = options?.directionalPairs as readonly StoredDirectionalPair[] | undefined;
  // Snapshot poseProps and directionalPairs so post-call mutation cannot alter runtime stripping,
  // neutral fills, fallback forwarding, or variants created later via createPresenceComponentVariant.
  const poseProps: readonly (StoredPoseProp | readonly StoredPoseProp[])[] | undefined = rawPoseProps?.map(entry =>
    Array.isArray(entry) ? entry.map(snapshotPosePropItem) : snapshotPosePropItem(entry as StoredPoseProp),
  );
  const directionalPairs: readonly StoredDirectionalPair[] | undefined =
    rawDirectionalPairs?.map(snapshotDirectionalPair);
  const coupledGroups = poseProps?.filter(Array.isArray) as readonly (readonly CoupledPoseEntry[])[] | undefined;
  const inOmittedKeys: PropertyKey[] = [];
  const outOmittedKeys: PropertyKey[] = [];
  if (poseProps) {
    for (const entry of poseProps) {
      const items: readonly StoredPoseProp[] = Array.isArray(entry) ? entry : [entry];
      for (const item of items) {
        if (item.in !== undefined) {
          inOmittedKeys.push(item.in);
          outOmittedKeys.push(item.in);
        }
        inOmittedKeys.push(item.to);
        outOmittedKeys.push(item.from);
      }
    }
  }
  if (directionalPairs) {
    for (const [, exitKey] of directionalPairs) {
      inOmittedKeys.push(exitKey);
    }
  }
  // Within each multi-axis pose group, an authored endpoint uses neutral values for omitted sibling axes
  // (e.g. fromX alone implies fromY = '0px') without affecting other groups or wholly omitted endpoints.
  const presenceFn: PresenceMotionFn<MotionParams> =
    typeof value === 'function'
      ? coupledGroups?.length
        ? params => value(applyCoupledPoseNeutrals(params, coupledGroups) as { element: HTMLElement } & MotionParams)
        : value
      : () => value;

  return Object.assign(
    (props: PresenceComponentProps & MotionParams) => {
      const itemContext = React.useContext(PresenceGroupChildContext);
      const merged = { ...itemContext, ...props };
      const skipMotions = useMotionBehaviourContext() === 'skip';

      const {
        appear,
        children,
        imperativeRef,
        onExit,
        onMotionFinish,
        onMotionStart,
        onMotionCancel,
        visible,
        unmountOnExit,
        ..._rest
      } = merged;
      const params = _rest as Exclude<typeof merged, PresenceComponentProps | typeof itemContext>;

      const [mounted, setMounted] = useMountedState(visible, unmountOnExit);
      const [child, childRef] = useChildElement(children, mounted);

      const handleRef = useMotionImperativeRef(imperativeRef);
      const optionsRef = React.useRef<{ appear?: boolean; params: MotionParams; skipMotions: boolean }>({
        appear,
        params,
        skipMotions,
      });

      const animateAtoms = useAnimateAtoms();
      const isFirstMount = useFirstMount();
      const isReducedMotion = useIsReducedMotion();

      const handleMotionStart = useEventCallback((direction: PresenceDirection) => {
        onMotionStart?.(null, { direction });
      });
      const handleMotionFinish = useEventCallback((direction: PresenceDirection) => {
        onMotionFinish?.(null, { direction });

        if (direction === 'exit' && unmountOnExit) {
          setMounted(false);
          onExit?.();
        }
      });

      const handleMotionCancel = useEventCallback((direction: PresenceDirection) => {
        onMotionCancel?.(null, { direction });
      });

      useIsomorphicLayoutEffect(() => {
        // Heads up!
        // We store the params in a ref to avoid re-rendering the component when the params change.
        optionsRef.current = { appear, params, skipMotions };
      });

      useIsomorphicLayoutEffect(
        () => {
          const element = childRef.current;

          if (!element) {
            return;
          }

          let handle: AnimationHandle | undefined;

          function cleanup() {
            if (!handle) {
              return;
            }

            // Heads up!
            //
            // If the animation is interruptible & is running, we don't want to cancel it as it will be reversed in
            // the next effect.
            if (IS_EXPERIMENTAL_INTERRUPTIBLE_MOTION && handle.isRunning()) {
              return;
            }

            handle.cancel();
            handleRef.current = undefined;
          }

          const presenceMotion = presenceFn({ element, ...optionsRef.current.params });
          const IS_EXPERIMENTAL_INTERRUPTIBLE_MOTION = (
            presenceMotion as PresenceMotion & { [INTERRUPTABLE_MOTION_SYMBOL]?: boolean }
          )[INTERRUPTABLE_MOTION_SYMBOL];

          if (IS_EXPERIMENTAL_INTERRUPTIBLE_MOTION) {
            handle = handleRef.current;

            if (handle && handle.isRunning()) {
              handle.reverse();

              return cleanup;
            }
          }

          const atoms = visible ? presenceMotion.enter : presenceMotion.exit;
          const direction: PresenceDirection = visible ? 'enter' : 'exit';

          // Heads up!
          // Initial styles are applied when the component is mounted for the first time and "appear" is set to "false" (otherwise animations are triggered)
          const applyInitialStyles = !optionsRef.current.appear && isFirstMount;
          const skipAnimationByConfig = optionsRef.current.skipMotions;

          if (!applyInitialStyles) {
            handleMotionStart(direction);
          }

          handle = animateAtoms(element, atoms, { isReducedMotion: isReducedMotion() });

          if (applyInitialStyles) {
            // Heads up!
            // .finish() is used in this case to skip animation and apply animation styles immediately
            handle.finish();

            return cleanup;
          }

          handleRef.current = handle;
          handle.setMotionEndCallbacks(
            () => handleMotionFinish(direction),
            () => handleMotionCancel(direction),
          );

          if (skipAnimationByConfig) {
            handle.finish();
          }

          return cleanup;
        },
        // Excluding `isFirstMount` from deps to prevent re-triggering the animation on subsequent renders
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [
          animateAtoms,
          childRef,
          handleRef,
          isReducedMotion,
          handleMotionFinish,
          handleMotionStart,
          handleMotionCancel,
          visible,
        ],
      );

      React.useEffect(() => {
        // Heads up!
        //
        // Dispose the handle when unmounting the component to clean up retained references. Doing it in a separate
        // effect to ensure that the component is unmounted.

        if (unmountOnExit && !mounted) {
          handleRef.current?.dispose();
        }
      }, [handleRef, unmountOnExit, mounted]);

      if (mounted) {
        return child;
      }

      return null;
    },
    {
      // Heads up!
      // Always normalize it to a function to simplify types
      [PRESENCE_MOTION_DEFINITION]: presenceFn,
      ...(poseProps || directionalPairs
        ? {
            [PRESENCE_COMPONENT_OPTIONS]: {
              ...(poseProps ? { poseProps } : {}),
              ...(directionalPairs ? { directionalPairs } : {}),
            },
          }
        : {}),
    },
    {
      // Wrap `enter` in its own motion component as a static method, e.g. <Fade.In>
      In: createMotionComponent<
        DirectionalMotionParams<MotionParams, PresenceInOmit<MotionParams, PoseProps, DirectionalPairs>>
      >(
        // If we have a motion function, strip any omitted directional keys from caller params
        // (before variant defaults merge) and pick `enter`.
        // Otherwise, pass the `enter` motion object directly.
        typeof value === 'function'
          ? inOmittedKeys.length
            ? params =>
                presenceFn(omitMotionParams(params, inOmittedKeys) as { element: HTMLElement } & MotionParams).enter
            : params => presenceFn(params as { element: HTMLElement } & MotionParams).enter
          : value.enter,
      ),

      // Wrap `exit` in its own motion component as a static method, e.g. <Fade.Out>
      Out: createMotionComponent<DirectionalMotionParams<MotionParams, PresenceOutOmit<MotionParams, PoseProps>>>(
        // For function-based components, strip omitted directional pose keys and forward any
        // configured `directionalPairs` source values to their exit counterparts before variant
        // defaults are merged (preserving any explicit exit value), then pick `exit`.
        typeof value === 'function'
          ? directionalPairs?.length
            ? params =>
                presenceFn(
                  applyDirectionalPairFallbacks(
                    outOmittedKeys.length ? omitMotionParams(params, outOmittedKeys) : params,
                    directionalPairs,
                  ) as { element: HTMLElement } & MotionParams,
                ).exit
            : outOmittedKeys.length
            ? params =>
                presenceFn(omitMotionParams(params, outOmittedKeys) as { element: HTMLElement } & MotionParams).exit
            : params => presenceFn(params as { element: HTMLElement } & MotionParams).exit
          : value.exit,
      ),
    },
  );
}
