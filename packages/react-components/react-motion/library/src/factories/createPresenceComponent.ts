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
  BasePresenceParams,
  MotionImperativeRef,
  PresenceMotionFn,
  PresenceDirection,
  AnimationHandle,
} from '../types';
import { useMotionBehaviourContext } from '../contexts/MotionBehaviourContext';
import type { MotionComponent } from './createMotionComponent';
import { createMotionComponent } from './createMotionComponent';
import { EXIT_TIMING_KEYS, applyCoupledPoseNeutrals, applyOutTimingDefaults, omitMotionParams } from './presenceParams';
import type { CoupledPoseEntry } from './presenceParams';

/**
 * A private symbol to store the motion definition on the component for variants.
 *
 * @internal
 */
export const PRESENCE_MOTION_DEFINITION = Symbol('PRESENCE_MOTION_DEFINITION');

/**
 * Retains pose mappings on the component so variants can reuse directional normalization.
 *
 * @internal
 */
export const PRESENCE_COMPONENT_OPTIONS = Symbol('PRESENCE_COMPONENT_OPTIONS');

type IsAny<T> = 0 extends 1 & T ? true : false;

type IsUnion<T, Copy = T> = [T] extends [never]
  ? false
  : T extends unknown
  ? [Copy] extends [T]
    ? false
    : true
  : never;

type IsSingleKey<T> = IsAny<T> extends true
  ? false
  : [T] extends [never]
  ? false
  : IsUnion<T> extends true
  ? false
  : true;

type KeysOfUnion<T> = T extends unknown ? keyof T : never;

/**
 * Selects explicitly declared property keys of a branch, excluding index signatures
 * (`string`, `number`, `symbol`, and template-literal index patterns) whose broad keys
 * can absorb required literal keys in `keyof`.
 */
type ExplicitKeys<Branch> = Branch extends unknown
  ? keyof { [Key in keyof Branch as {} extends Record<Key, 1> ? never : Key]: 1 }
  : never;

type ExplicitOptionalKeysOfBranch<Branch> = keyof {
  [Key in keyof Branch as {} extends Record<Key, 1> ? never : {} extends Pick<Branch, Key> ? Key : never]: 1;
};

type IndexSignatureKeysOfBranch<Branch> = keyof {
  [Key in keyof Branch as {} extends Record<Key, 1> ? Key : never]: 1;
};

type IsKeyShadowedByIndexSignature<Branch, Key extends PropertyKey> = [IndexSignatureKeysOfBranch<Branch>] extends [
  never,
]
  ? false
  : Record<Key, 1> extends { [K in IndexSignatureKeysOfBranch<Branch>]: never }
  ? false
  : true;

/**
 * Evaluates to `true` if `Key` cannot safely be mapped or stripped in at least one union branch:
 * it is not an explicit optional property in that branch, it is covered by an overlapping index signature
 * (including numeric index signatures covering numeric literal names such as `'0'` or `'Infinity'`, which
 * would survive directional omission on `.In`/`.Out`), or its value type is `any` (which would bypass
 * cross-branch endpoint and `neutral` compatibility checks).
 */
type UnsafePoseKeyInSomeBranch<MotionParams, Key extends PropertyKey> = MotionParams extends unknown
  ? Key extends ExplicitOptionalKeysOfBranch<MotionParams>
    ? IsKeyShadowedByIndexSignature<MotionParams, Key> extends true
      ? true
      : Key extends keyof MotionParams
      ? IsAny<MotionParams[Key]> extends true
        ? true
        : never
      : true
    : true
  : never;

/**
 * Selects explicitly declared keys that are optional, non-`any`, and not shadowed by an overlapping index
 * signature in every union branch of `MotionParams`. Directional `.In` and `.Out` components omit opposite
 * and `in` pose props at runtime, so only these keys can safely be mapped in `poseProps` or stripped.
 */
type OptionalMotionParamKeys<MotionParams> = {
  [Key in Extract<ExplicitKeys<MotionParams>, keyof MotionParams>]: [
    UnsafePoseKeyInSomeBranch<MotionParams, Key>,
  ] extends [never]
    ? Key
    : never;
}[Extract<ExplicitKeys<MotionParams>, keyof MotionParams>];

/**
 * Selects optional motion parameter keys eligible for `poseProps` mappings, excluding timing keys
 * (`BasePresenceParams`) so coupled neutral fills cannot collide with `.Out` timing precedence,
 * root presence controls (`PresenceComponentProps` and `onExit`) and `replayKey` because the factories
 * consume them before invoking the motion function, `'element'` so runtime stripping cannot delete the
 * factory-injected DOM element, React-reserved `'key'`, `'ref'`, `'__source'`, and `'__self'`,
 * `'__proto__'` so neutral assignment cannot invoke `Object.prototype.__proto__`, and `symbol` keys
 * because React element delivery of symbol props is not portable across JSX runtimes.
 */
type PoseCandidateKeys<MotionParams> = Exclude<
  OptionalMotionParamKeys<MotionParams>,
  | keyof BasePresenceParams
  | keyof PresenceComponentProps
  | 'element'
  | 'key'
  | 'ref'
  | '__source'
  | '__self'
  | 'replayKey'
  | 'onExit'
  | '__proto__'
  | symbol
>;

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
 * Each prop maps to its key or never; the final indexed access collects the compatible keys into a union.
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

type ExitTimingKey = Extract<keyof BasePresenceParams, `exit${string}`>;

type TimingPair =
  | readonly ['duration', 'exitDuration']
  | readonly ['easing', 'exitEasing']
  | readonly ['delay', 'exitDelay'];

type IncompatibleTimingPairInBranch<
  Branch,
  Pair extends TimingPair,
  AllKeys extends PropertyKey,
> = Pair extends readonly [infer Src extends string, infer Dst extends string]
  ? Dst extends AllKeys
    ? Dst extends keyof Branch
      ? IsAny<Branch[Dst]> extends true
        ? never
        : unknown extends Branch[Dst]
        ? never
        : Src extends keyof Branch
        ? IsAny<Branch[Src]> extends true
          ? true
          : [NonNullable<Branch[Src]>] extends [NonNullable<Branch[Dst]>]
          ? never
          : true
        : true
      : true
    : never
  : never;

/**
 * Evaluates to `true` if `.Out` timing forwarding (`duration -> exitDuration`, `easing -> exitEasing`,
 * `delay -> exitDelay`) can violate `MotionParams` in any union branch:
 * - whenever any branch declares an `exit*` key, every branch must also declare that `exit*` key
 *   (preventing `.Out` from forging an `'exit*' in params` discriminator via spreads or untagged unions), and
 * - unless `Branch[Dst]` is `any` or `unknown`, that branch must also declare the matching ordinary timing key
 *   whose defined value type is assignable to `NonNullable<Branch[Dst]>` (preserving branch-local tagged timing
 *   unions while preventing undeclared spread values from overwriting `Branch[Dst]`).
 */
type IncompatibleOutTimingInSomeBranch<
  MotionParams,
  AllKeys extends PropertyKey = KeysOfUnion<MotionParams>,
> = MotionParams extends unknown ? IncompatibleTimingPairInBranch<MotionParams, TimingPair, AllKeys> : never;

/**
 * Collects exit timing keys (`exitDuration`, `exitEasing`, `exitDelay`) that are required or shadowed by an
 * overlapping index signature in at least one union branch and therefore cannot be safely stripped by `.In`.
 */
type BlockedExitTimingInSomeBranch<MotionParams> = MotionParams extends unknown
  ?
      | {
          [Key in Extract<ExitTimingKey, keyof MotionParams>]-?: {} extends Pick<MotionParams, Key> ? never : Key;
        }[Extract<ExitTimingKey, keyof MotionParams>]
      | {
          [Key in ExitTimingKey]: IsKeyShadowedByIndexSignature<MotionParams, Key> extends true ? Key : never;
        }[ExitTimingKey]
  : never;

type PosePropEntry<MotionParams extends Record<string, MotionParam>> = [
  BlockedExitTimingInSomeBranch<MotionParams>,
] extends [never]
  ?
      | PosePropMapping<MotionParams, false>
      | readonly [PosePropMapping<MotionParams, true>, ...PosePropMapping<MotionParams, true>[]]
      | readonly [...PosePropMapping<MotionParams, true>[], PosePropMapping<MotionParams, true>]
  : never;

/**
 * Validates that a single pose mapping declares singleton literal keys for `from`, `to`, and any defined `in`
 * (rejecting `any`, union-valued keys, and conditional `in?: Key | undefined` whose runtime deletion would be
 * narrower than compile-time omission).
 */
type ValidatePoseItem<Item> = IsAny<Item> extends true
  ? never
  : Item extends { readonly from: infer From; readonly to: infer To }
  ? IsSingleKey<From> extends true
    ? IsSingleKey<To> extends true
      ? 'in' extends keyof Item
        ? [Exclude<Item['in'], undefined>] extends [never]
          ? Item
          : undefined extends Item['in']
          ? never
          : IsSingleKey<Item['in']> extends true
          ? Item
          : never
        : Item
      : never
    : never
  : never;

type ValidatePoseItemTuple<Tuple extends readonly unknown[]> = IsAny<Tuple> extends true
  ? never
  : Tuple extends readonly [infer Head, ...infer Tail]
  ? [ValidatePoseItemTuple<Tail>] extends [never]
    ? never
    : readonly [ValidatePoseItem<Head>, ...ValidatePoseItemTuple<Tail>]
  : Tuple extends readonly [...infer Init, infer Last]
  ? [ValidatePoseItemTuple<Init>] extends [never]
    ? never
    : readonly [...ValidatePoseItemTuple<Init>, ValidatePoseItem<Last>]
  : Tuple extends readonly []
  ? readonly []
  : Tuple extends readonly (infer Elem)[]
  ? IsAny<Elem> extends true
    ? never
    : Tuple
  : never;

type ValidateCoupledGroup<Group> = IsAny<Group> extends true
  ? never
  : Group extends readonly [infer Head, ...infer Tail]
  ? [ValidatePoseItemTuple<Tail>] extends [never]
    ? never
    : readonly [ValidatePoseItem<Head>, ...ValidatePoseItemTuple<Tail>]
  : Group extends readonly [...infer Init, infer Last]
  ? [ValidatePoseItemTuple<Init>] extends [never]
    ? never
    : readonly [...ValidatePoseItemTuple<Init>, ValidatePoseItem<Last>]
  : never;

type ValidatePoseEntry<Entry> = IsAny<Entry> extends true
  ? never
  : Entry extends readonly unknown[]
  ? ValidateCoupledGroup<Entry>
  : ValidatePoseItem<Entry>;

type ValidatePoseTuple<Tuple extends readonly unknown[]> = IsAny<Tuple> extends true
  ? never
  : Tuple extends readonly [infer Head, ...infer Tail]
  ? [ValidatePoseTuple<Tail>] extends [never]
    ? never
    : readonly [ValidatePoseEntry<Head>, ...ValidatePoseTuple<Tail>]
  : Tuple extends readonly [...infer Init, infer Last]
  ? [ValidatePoseTuple<Init>] extends [never]
    ? never
    : readonly [...ValidatePoseTuple<Init>, ValidatePoseEntry<Last>]
  : Tuple extends readonly []
  ? readonly []
  : Tuple extends readonly (infer Elem)[]
  ? IsAny<Elem> extends true
    ? never
    : Tuple
  : never;

type ValidatePoseProps<PoseProps extends readonly unknown[]> = IsAny<PoseProps> extends true
  ? never
  : PoseProps extends unknown
  ? ValidatePoseTuple<PoseProps>
  : never;

type InOmitOfSingleItem<MotionParams, Item> = IsAny<Item> extends true
  ? never
  : Item extends { readonly to: infer T extends PropertyKey }
  ?
      | Extract<
          T | (Item extends { readonly in?: infer I } ? Exclude<I, undefined> : never),
          OptionalMotionParamKeys<MotionParams>
        >
      | Extract<ExitTimingKey, KeysOfUnion<MotionParams>>
  : never;

type OutOmitOfSingleItem<MotionParams, Item> = IsAny<Item> extends true
  ? never
  : Item extends { readonly from: infer F extends PropertyKey }
  ? Extract<
      F | (Item extends { readonly in?: infer I } ? Exclude<I, undefined> : never),
      OptionalMotionParamKeys<MotionParams>
    >
  : never;

type GuaranteedInOmitOfItem<MotionParams, Item> = IsAny<Item> extends true
  ? never
  : [Item] extends [never]
  ? never
  : (Item extends unknown ? (arg: [InOmitOfSingleItem<MotionParams, Item>]) => void : never) extends (
      arg: [infer I extends PropertyKey],
    ) => void
  ? I
  : never;

type GuaranteedOutOmitOfItem<MotionParams, Item> = IsAny<Item> extends true
  ? never
  : [Item] extends [never]
  ? never
  : (Item extends unknown ? (arg: [OutOmitOfSingleItem<MotionParams, Item>]) => void : never) extends (
      arg: [infer I extends PropertyKey],
    ) => void
  ? I
  : never;

type GuaranteedInOmitOfItemTuple<MotionParams, Tuple extends readonly unknown[]> = IsAny<Tuple> extends true
  ? never
  : Tuple extends readonly [infer Head, ...infer Tail]
  ? GuaranteedInOmitOfItem<MotionParams, Head> | GuaranteedInOmitOfItemTuple<MotionParams, Tail>
  : Tuple extends readonly [...infer Init, infer Last]
  ? GuaranteedInOmitOfItemTuple<MotionParams, Init> | GuaranteedInOmitOfItem<MotionParams, Last>
  : never;

type GuaranteedOutOmitOfItemTuple<MotionParams, Tuple extends readonly unknown[]> = IsAny<Tuple> extends true
  ? never
  : Tuple extends readonly [infer Head, ...infer Tail]
  ? GuaranteedOutOmitOfItem<MotionParams, Head> | GuaranteedOutOmitOfItemTuple<MotionParams, Tail>
  : Tuple extends readonly [...infer Init, infer Last]
  ? GuaranteedOutOmitOfItemTuple<MotionParams, Init> | GuaranteedOutOmitOfItem<MotionParams, Last>
  : never;

type GuaranteedInOmitOfEntry<MotionParams, Entry> = IsAny<Entry> extends true
  ? never
  : [Entry] extends [never]
  ? never
  : (
      Entry extends unknown
        ? (
            arg: [
              Entry extends unknown[]
                ? never
                : Entry extends readonly unknown[]
                ? GuaranteedInOmitOfItemTuple<MotionParams, Entry>
                : InOmitOfSingleItem<MotionParams, Entry>,
            ],
          ) => void
        : never
    ) extends (arg: [infer I extends PropertyKey]) => void
  ? I
  : never;

type GuaranteedOutOmitOfEntry<MotionParams, Entry> = IsAny<Entry> extends true
  ? never
  : [Entry] extends [never]
  ? never
  : (
      Entry extends unknown
        ? (
            arg: [
              Entry extends unknown[]
                ? never
                : Entry extends readonly unknown[]
                ? GuaranteedOutOmitOfItemTuple<MotionParams, Entry>
                : OutOmitOfSingleItem<MotionParams, Entry>,
            ],
          ) => void
        : never
    ) extends (arg: [infer I extends PropertyKey]) => void
  ? I
  : never;

type GuaranteedInOmitOfPoseTuple<MotionParams, Tuple extends readonly unknown[]> = IsAny<Tuple> extends true
  ? never
  : Tuple extends readonly [infer Head, ...infer Tail]
  ? GuaranteedInOmitOfEntry<MotionParams, Head> | GuaranteedInOmitOfPoseTuple<MotionParams, Tail>
  : Tuple extends readonly [...infer Init, infer Last]
  ? GuaranteedInOmitOfPoseTuple<MotionParams, Init> | GuaranteedInOmitOfEntry<MotionParams, Last>
  : never;

type GuaranteedOutOmitOfPoseTuple<MotionParams, Tuple extends readonly unknown[]> = IsAny<Tuple> extends true
  ? never
  : Tuple extends readonly [infer Head, ...infer Tail]
  ? GuaranteedOutOmitOfEntry<MotionParams, Head> | GuaranteedOutOmitOfPoseTuple<MotionParams, Tail>
  : Tuple extends readonly [...infer Init, infer Last]
  ? GuaranteedOutOmitOfPoseTuple<MotionParams, Init> | GuaranteedOutOmitOfEntry<MotionParams, Last>
  : never;

type SingleBranchInOmit<MotionParams extends Record<string, MotionParam>, PoseProps extends readonly unknown[]> = [
  BlockedExitTimingInSomeBranch<MotionParams>,
] extends [never]
  ? PoseProps extends unknown[]
    ? never
    : GuaranteedInOmitOfPoseTuple<MotionParams, PoseProps>
  : never;

type SingleBranchOutOmit<MotionParams extends Record<string, MotionParam>, PoseProps extends readonly unknown[]> = [
  BlockedExitTimingInSomeBranch<MotionParams>,
] extends [never]
  ? PoseProps extends unknown[]
    ? never
    : GuaranteedOutOmitOfPoseTuple<MotionParams, PoseProps>
  : never;

/**
 * Maps temporal endpoint props for presence and Prism-strict directional components.
 *
 * Use a single mapping object for a scalar pose (such as opacity, scale, or DOM-measured size without an `in` prop),
 * or a nested array of mappings for coupled axes of one multi-axis pose (such as X and Y translation) where `neutral`
 * fills omitted sibling axes within that group only. Authoring any axis of a coupled endpoint resets omitted sibling
 * axes to `neutral` before variant defaults merge (so overriding `fromX` on a variant with a `fromY` default resets
 * `fromY` to `neutral` rather than combining them diagonally). Coupled pose groups assume disjoint keys across groups
 * and endpoint roles (`from`, `in`, `to`), and pose keys cannot use timing keys (`BasePresenceParams`), root
 * presence controls (`PresenceComponentProps`, `'onExit'`), `'element'`, `'key'`, `'ref'`, `'__source'`, `'__self'`,
 * `'replayKey'`, `'__proto__'`, or symbol keys. Each `from`, `in`, and `to` entry must be a single literal key.
 *
 * When non-empty `poseProps` is provided, `.In` accepts `from*` pose props and omits mapped `in*`/`to*` props plus
 * exit timing keys (`exitDuration`, `exitEasing`, `exitDelay`) both in types and at runtime (so `exit*` timing keys
 * must be optional or absent and not shadowed by an overlapping index signature in any union branch), and `.Out`
 * accepts `to*` pose props while omitting mapped `in*` and `from*` props. Passing `{ poseProps: [] }` keeps `.In`
 * and `.Out` at the full motion parameter surface while still opting `.Out` into ordinary-to-exit timing forwarding.
 * Whenever `poseProps` is provided (including `[]`), any branch declaring an `exit*` key (whose type is not `any` or
 * `unknown`) must also declare its compatible ordinary counterpart (`duration`, `easing`, `delay`), and every union
 * branch must agree on whether that `exit*` key exists (for example by extending `BasePresenceParams`), because `.Out`
 * copies defined ordinary timing values onto undefined `exit*` keys at runtime.
 *
 * @example
 * ```ts
 * type Params = {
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
 * } as const satisfies PresenceComponentOptions<Params>;
 * // Authoring fromX without fromY fills fromY = '0px' without affecting fromScale.
 * ```
 */
export type PresenceComponentOptions<
  MotionParams extends Record<string, MotionParam>,
  PoseProps extends readonly PosePropEntry<MotionParams>[] = readonly PosePropEntry<MotionParams>[],
> = [IncompatibleOutTimingInSomeBranch<MotionParams>] extends [never]
  ? {
      /** One entry per independent pose: a scalar mapping or a coupled multi-axis group. */
      poseProps: PoseProps & NoInfer<ValidatePoseProps<PoseProps>>;
    }
  : {
      /**
       * Ordinary timing keys (`duration`, `easing`, `delay`) must be assignable to their `exit*`
       * counterparts in every union branch and cannot forge a cross-branch `exit*` discriminator
       * when `poseProps` is configured.
       */
      poseProps: never;
    };

type PresenceOptionsArgs<
  MotionParams extends Record<string, MotionParam>,
  PoseProps extends readonly PosePropEntry<MotionParams>[],
> = [PoseProps] extends [never]
  ? [options?: never]
  : [] extends PoseProps
  ? [options?: PresenceComponentOptions<MotionParams, PoseProps>]
  : [options: PresenceComponentOptions<MotionParams, PoseProps>];

type PresenceInOmit<
  MotionParams extends Record<string, MotionParam>,
  PoseProps extends readonly unknown[],
> = IsAny<PoseProps> extends true
  ? never
  : [PoseProps] extends [never]
  ? never
  : (PoseProps extends unknown ? (arg: [SingleBranchInOmit<MotionParams, PoseProps>]) => void : never) extends (
      arg: [infer I extends PropertyKey],
    ) => void
  ? I
  : never;

type PresenceOutOmit<
  MotionParams extends Record<string, MotionParam>,
  PoseProps extends readonly unknown[],
> = IsAny<PoseProps> extends true
  ? never
  : [PoseProps] extends [never]
  ? never
  : (PoseProps extends unknown ? (arg: [SingleBranchOutOmit<MotionParams, PoseProps>]) => void : never) extends (
      arg: [infer I extends PropertyKey],
    ) => void
  ? I
  : never;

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
    poseProps: readonly (StoredPoseProp | readonly StoredPoseProp[])[];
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

const INTERRUPTABLE_MOTION_SYMBOL = Symbol.for('interruptablePresence');

/**
 * Creates a presence component with directional `.In` and `.Out` motion components.
 *
 * When passing `options.poseProps`, annotate `MotionParams` on `value` (for example with `PresenceMotionFn<Params>`
 * or an inline parameter type) instead of supplying a single explicit `<Params>` type argument, so TypeScript can
 * infer the exact `poseProps` tuple and directional omissions. Mapped pose props must be optional on `MotionParams`
 * because `.In` and `.Out` omit opposite and `in` endpoints at runtime.
 */
export function createPresenceComponent<
  MotionParams extends Record<string, MotionParam> = {},
  const PoseProps extends readonly PosePropEntry<MotionParams>[] = readonly [],
>(
  value: PresenceMotion | PresenceMotionFn<MotionParams>,
  ...args: PresenceOptionsArgs<MotionParams, PoseProps>
): PresenceComponent<MotionParams, PresenceInOmit<MotionParams, PoseProps>, PresenceOutOmit<MotionParams, PoseProps>> {
  const options = args[0];
  const rawPoseProps = options?.poseProps as readonly (StoredPoseProp | readonly StoredPoseProp[])[] | undefined;
  // Snapshot poseProps (including nested coupled groups and mapping objects) so post-call mutation cannot alter
  // runtime stripping/neutrals or diverge variants created later via createPresenceComponentVariant.
  const poseProps: readonly (StoredPoseProp | readonly StoredPoseProp[])[] | undefined = rawPoseProps?.map(entry =>
    Array.isArray(entry) ? entry.map(snapshotPosePropItem) : snapshotPosePropItem(entry as StoredPoseProp),
  );
  const coupledGroups = poseProps?.filter(Array.isArray) as readonly (readonly CoupledPoseEntry[])[] | undefined;
  const inOmittedPoseKeys: PropertyKey[] = [];
  const outOmittedPoseKeys: PropertyKey[] = [];
  if (poseProps) {
    for (const entry of poseProps) {
      const items: readonly StoredPoseProp[] = Array.isArray(entry) ? entry : [entry];
      for (const item of items) {
        if (item.in !== undefined) {
          inOmittedPoseKeys.push(item.in);
          outOmittedPoseKeys.push(item.in);
        }
        inOmittedPoseKeys.push(item.to);
        outOmittedPoseKeys.push(item.from);
      }
    }
    if (inOmittedPoseKeys.length) {
      inOmittedPoseKeys.push(...EXIT_TIMING_KEYS);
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
      ...(poseProps ? { [PRESENCE_COMPONENT_OPTIONS]: { poseProps } } : {}),
    },
    {
      // Wrap `enter` in its own motion component as a static method, e.g. <Fade.In>
      In: createMotionComponent<DirectionalMotionParams<MotionParams, PresenceInOmit<MotionParams, PoseProps>>>(
        // If we have a motion function, strip any omitted directional pose keys from caller params
        // (before variant defaults merge) and pick `enter`.
        // Otherwise, pass the `enter` motion object directly.
        typeof value === 'function'
          ? inOmittedPoseKeys.length
            ? params =>
                presenceFn(omitMotionParams(params, inOmittedPoseKeys) as { element: HTMLElement } & MotionParams).enter
            : params => presenceFn(params as { element: HTMLElement } & MotionParams).enter
          : value.enter,
      ),

      // Wrap `exit` in its own motion component as a static method, e.g. <Fade.Out>
      Out: createMotionComponent<DirectionalMotionParams<MotionParams, PresenceOutOmit<MotionParams, PoseProps>>>(
        // For function-based components configured with `poseProps`, strip omitted directional pose keys,
        // forward explicit ordinary timing props to `exit*` before variant defaults are merged
        // (preserving any explicit `exit*` value), and pick `exit`.
        // Components created without `poseProps` pass runtime params through unchanged for backwards compatibility.
        typeof value === 'function'
          ? poseProps !== undefined
            ? params =>
                presenceFn(
                  applyOutTimingDefaults(
                    outOmittedPoseKeys.length ? omitMotionParams(params, outOmittedPoseKeys) : params,
                  ) as { element: HTMLElement } & MotionParams,
                ).exit
            : params => presenceFn(params as { element: HTMLElement } & MotionParams).exit
          : value.exit,
      ),
    },
  );
}
