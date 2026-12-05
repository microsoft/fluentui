import type { BasePresenceParams, MotionParam } from '../types';

type ExitTimingSuffix = {
  [Key in keyof BasePresenceParams]-?: Key extends `exit${infer Suffix}`
    ? Lowercase<Suffix> extends keyof BasePresenceParams
      ? Suffix
      : never
    : never;
}[keyof BasePresenceParams];

const EXIT_TIMING_SUFFIXES: readonly ExitTimingSuffix[] = ['Duration', 'Easing', 'Delay'];
const POSE_ENDPOINTS = ['from', 'in', 'to'] as const;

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
 * Copies defined ordinary timing props (`duration`, `easing`, `delay`) onto their
 * undefined `exit*` counterparts without mutating `params`.
 *
 * @internal
 */
export function applyOutTimingDefaults<Params extends Record<PropertyKey, unknown>>(params: Params): Params {
  const next: Record<PropertyKey, unknown> = { ...params };
  for (const suffix of EXIT_TIMING_SUFFIXES) {
    const src = suffix.toLowerCase();
    const dst = `exit${suffix}`;
    if (next[dst] === undefined && next[src] !== undefined) {
      next[dst] = next[src];
    }
  }
  return next as Params;
}

/**
 * Within each coupled multi-axis pose group, when any axis of an endpoint (`from`, `in`, or `to`)
 * is defined on `params`, fills omitted sibling axes of that same group and endpoint with their
 * declared `neutral` value without mutating `params`.
 *
 * Assumes pose keys are disjoint across coupled groups and endpoint roles (`from`, `in`, `to`).
 *
 * @internal
 */
export function applyCoupledPoseNeutrals<Params extends Record<PropertyKey, unknown>>(
  params: Params,
  coupledGroups: readonly (readonly CoupledPoseEntry[])[],
): Params {
  const next: Record<PropertyKey, unknown> = { ...params };
  for (const group of coupledGroups) {
    for (const ep of POSE_ENDPOINTS) {
      if (group.some(p => p[ep] !== undefined && next[p[ep]!] !== undefined)) {
        for (const p of group) {
          const k = p[ep];
          if (k !== undefined && next[k] === undefined && p.neutral !== undefined) {
            next[k] = p.neutral;
          }
        }
      }
    }
  }
  return next as Params;
}
