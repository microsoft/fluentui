import type { MotionParam } from '../types';

const POSE_ENDPOINTS = ['from', 'in', 'to'] as const;
const hasOwn = Object.prototype.hasOwnProperty;

/**
 * Standard enter/exit timing parameter pairs matching `BasePresenceParams`, for use with
 * `createPresenceComponent`'s `directionalPairs` option.
 *
 * @public
 */
export const BASE_PRESENCE_TIMING_PAIRS = [
  ['duration', 'exitDuration'],
  ['easing', 'exitEasing'],
  ['delay', 'exitDelay'],
] as const;

/**
 * Single axis mapping entry within a coupled multi-axis pose group.
 *
 * @internal
 */
export type CoupledPoseEntry = {
  from: PropertyKey;
  in?: PropertyKey;
  to: PropertyKey;
  neutral?: MotionParam;
};

/**
 * A `[source, exit]` parameter pair where `exit` is omitted on `.In` and defaulted from `source`
 * on `.Out` when absent or `undefined`.
 *
 * @internal
 */
export type StoredDirectionalPair = readonly [PropertyKey, PropertyKey];

/**
 * Returns a shallow copy of `params` with any own keys in `omittedKeys` removed, without mutating `params`.
 *
 * @internal
 */
export function omitMotionParams(
  params: Record<PropertyKey, unknown>,
  omittedKeys: readonly PropertyKey[],
): Record<PropertyKey, unknown> {
  const next: Record<PropertyKey, unknown> = { ...params };
  for (const key of omittedKeys) {
    delete next[key];
  }
  return next;
}

/**
 * Copies own, defined source parameters onto their absent or `undefined` paired exit parameters
 * without mutating `params`.
 *
 * @internal
 */
export function applyDirectionalPairFallbacks(
  params: Record<PropertyKey, unknown>,
  pairs: readonly StoredDirectionalPair[],
): Record<PropertyKey, unknown> {
  const next: Record<PropertyKey, unknown> = { ...params };
  for (const [src, dst] of pairs) {
    if ((!hasOwn.call(next, dst) || next[dst] === undefined) && hasOwn.call(params, src) && params[src] !== undefined) {
      next[dst] = params[src];
    }
  }
  return next;
}

/**
 * Within each coupled multi-axis pose group, when any axis of an endpoint (`from`, `in`, or `to`)
 * is an own, defined property on `params`, fills absent or `undefined` sibling axes of that same
 * group and endpoint with their declared `neutral` value without mutating `params`.
 *
 * Assumes pose keys are disjoint across coupled groups, endpoint roles (`from`, `in`, `to`),
 * and `directionalPairs`.
 *
 * @internal
 */
export function applyCoupledPoseNeutrals(
  params: Record<PropertyKey, unknown>,
  coupledGroups: readonly (readonly CoupledPoseEntry[])[],
): Record<PropertyKey, unknown> {
  const next: Record<PropertyKey, unknown> = { ...params };
  for (const group of coupledGroups) {
    for (const ep of POSE_ENDPOINTS) {
      if (group.some(p => p[ep] !== undefined && hasOwn.call(next, p[ep]!) && next[p[ep]!] !== undefined)) {
        for (const p of group) {
          const k = p[ep];
          if (k !== undefined && (!hasOwn.call(next, k) || next[k] === undefined) && p.neutral !== undefined) {
            next[k] = p.neutral;
          }
        }
      }
    }
  }
  return next;
}
