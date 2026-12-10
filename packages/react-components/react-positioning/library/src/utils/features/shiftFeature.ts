import type { SideObject } from '../../types';
import { boundaryClip, boundaryOverflow, clamp, endOf, lengthOf, startOf } from './shared';
import type { Axis, Coords, PositioningFeature } from './types';

/**
 * Ordered bounds checks: unlike `clamp`, inverted bounds (e.g. an offset that pushes the floating element past the
 * target) resolve to `max` unless the value is below `min`.
 */
export const limit = (min: number, value: number, max: number): number =>
  value < min ? min : value > max ? max : value;
/** Moves the coordinate on the axis by the least amount that removes the overflow */
const shiftOverflow = (coords: Coords, axis: Axis, overflow: SideObject) =>
  (coords[axis] = clamp(coords[axis] + overflow[startOf(axis)], coords[axis], coords[axis] - overflow[endOf(axis)]));

/**
 * Keeps the container in the overflow boundary (`overflowBoundary`, `overflowBoundaryPadding`) by moving it along the
 * target, and away from it with `shiftToCoverTarget` or `unstable_disableTether`.
 * @internal
 */
export const shiftFeature: PositioningFeature = ({ options }) => {
  const { unstable_disableTether: disableTether } = options;
  const shiftCross = disableTether ? disableTether === 'all' : !!options.shiftToCoverTarget;
  return {
    measure: context => boundaryClip(context, 'shift'),
    shift: context => {
      const { reference, floating, main, cross, isStart, coords, delta } = context;
      const values = boundaryOverflow(context, 'shift');
      shiftOverflow(coords, main, values);
      if (shiftCross) {
        shiftOverflow(coords, cross, values);
      }
      context.shifted = { [main]: true, [cross]: shiftCross };
      // Shifting on the cross axis, and disabling the tether on one axis, keep the floating element next to the target
      if (disableTether !== 'all' && (shiftCross || disableTether)) {
        const crossLength = lengthOf(cross);
        coords[cross] = limit(
          reference[cross] - floating[crossLength] + (isStart ? delta[cross] : 0),
          coords[cross],
          reference[cross] + reference[crossLength] + (isStart ? 0 : delta[cross]),
        );
      }
    },
  };
};
