import { createComputePosition } from './createComputePosition';
import { arrowFeature } from './features/arrowFeature';
import { autoSizeFeature } from './features/autoSizeFeature';
import { coverTargetFeature } from './features/coverTargetFeature';
import { flipFeature } from './features/flipFeature';
import { hideFeature } from './features/hideFeature';
import { matchTargetSizeFeature } from './features/matchTargetSizeFeature';
import { shiftFeature } from './features/shiftFeature';
import type { ComputePositionFn, PositioningFeature } from './features/types';

export { limit } from './features/shiftFeature';
export type { ComputePositionResult } from './features/types';

/** All positioning features, in the order of their steps. @internal */
export const ALL_POSITIONING_FEATURES: readonly PositioningFeature[] = [
  matchTargetSizeFeature,
  coverTargetFeature,
  flipFeature,
  shiftFeature,
  autoSizeFeature,
  hideFeature,
  arrowFeature,
];

/**
 * Fluent-specific pipeline with all positioning features. Measurements and all coordinates use the floating
 * containing block's CSS pixels; clipping rectangles use viewport pixels.
 */
export const computePosition: ComputePositionFn = /*#__PURE__*/ createComputePosition(ALL_POSITIONING_FEATURES);
