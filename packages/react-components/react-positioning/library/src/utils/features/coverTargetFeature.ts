import { lengthOf } from './shared';
import type { PositioningFeature } from './types';

/**
 * Moves the container over the target (`coverTarget`) on the axis that leads away from it.
 * @internal
 */
export const coverTargetFeature: PositioningFeature = ({ options }) => ({
  cover: ({ reference, cross, isStart, coords }) => {
    if (options.coverTarget) {
      coords[cross] += (isStart ? 1 : -1) * reference[lengthOf(cross)];
    }
  },
});
