import type { BasePresenceParams, MotionParam } from '../types';

type ExitTimingSuffix = {
  [Key in keyof BasePresenceParams]-?: Key extends `exit${infer Suffix}`
    ? Lowercase<Suffix> extends keyof BasePresenceParams
      ? Suffix
      : never
    : never;
}[keyof BasePresenceParams];

const EXIT_TIMING_SUFFIXES: readonly ExitTimingSuffix[] = ['Duration', 'Easing', 'Delay'];
export const EXIT_TIMING_KEYS: readonly `exit${ExitTimingSuffix}`[] = ['exitDuration', 'exitEasing', 'exitDelay'];
const POSE_ENDPOINTS = ['from', 'in', 'to'] as const;
const hasOwn = Object.prototype.hasOwnProperty;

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
 * Copies own, defined ordinary timing props (`duration`, `easing`, `delay`) onto their
 * absent or `undefined` `exit*` counterparts without mutating `params`.
 *
 * @internal
 */
export function applyOutTimingDefaults(params: Record<PropertyKey, unknown>): Record<PropertyKey, unknown> {
  const next: Record<PropertyKey, unknown> = { ...params };
  for (const suffix of EXIT_TIMING_SUFFIXES) {
    const src = suffix.toLowerCase();
    const dst = `exit${suffix}`;
    if ((!hasOwn.call(next, dst) || next[dst] === undefined) && hasOwn.call(next, src) && next[src] !== undefined) {
      next[dst] = next[src];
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
 * and timing keys (`BasePresenceParams`).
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
