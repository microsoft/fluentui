import type { BasePresenceParams, PresenceDirectionalTiming } from '../types';

/**
 * Projects directional `.In` timing keys onto `BasePresenceParams` without spreading the caller object
 * or materializing undefined keys.
 */
export function mapDirectionalTimingIn(params: PresenceDirectionalTiming): BasePresenceParams {
  const mapped: BasePresenceParams = {};
  if (params.duration !== undefined) {
    mapped.duration = params.duration;
  }
  if (params.easing !== undefined) {
    mapped.easing = params.easing;
  }
  if (params.delay !== undefined) {
    mapped.delay = params.delay;
  }
  return mapped;
}

/**
 * Projects directional `.Out` timing keys onto exit timing keys of `BasePresenceParams` without spreading
 * the caller object or materializing undefined keys.
 */
export function mapDirectionalTimingOut(params: PresenceDirectionalTiming): BasePresenceParams {
  const mapped: BasePresenceParams = {};
  if (params.duration !== undefined) {
    mapped.exitDuration = params.duration;
  }
  if (params.easing !== undefined) {
    mapped.exitEasing = params.easing;
  }
  if (params.delay !== undefined) {
    mapped.exitDelay = params.delay;
  }
  return mapped;
}
