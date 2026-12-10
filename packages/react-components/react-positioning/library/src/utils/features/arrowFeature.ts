import { getOffsetParent } from '../geometry/coordinateSpace';
import { getDimensions } from '../geometry/dimensions';
import { clamp, lengthOf } from './shared';
import type { PositioningFeature } from './types';

/**
 * Centers the arrow (`arrow`) on the target within the arrow padding (`arrowPadding`), and moves the container when
 * the arrow can't point at the target.
 * @internal
 */
export const arrowFeature: PositioningFeature = ({ arrow, options: { arrowPadding = 0 } }) => ({
  arrow: context => {
    if (arrow) {
      const { reference, floating, align, main, coords, container } = context;
      const mainLength = lengthOf(main);
      const client = main === 'x' ? 'clientWidth' : 'clientHeight';
      const arrowLength = getDimensions(arrow)[mainLength];
      const parent = getOffsetParent(arrow);
      const clientSize = (parent && parent[client]) || container[client] || floating[mainLength];
      const inset = Math.min(arrowPadding, clientSize / 2 - arrowLength / 2 - 1);
      const startDiff = coords[main] - reference[main];
      const endDiff = reference[mainLength] + reference[main] - coords[main] - floating[mainLength];
      const center = clientSize / 2 - arrowLength / 2 + endDiff / 2 - startDiff / 2;
      const arrowOffset = clamp(inset, center, clientSize - arrowLength - inset);
      const adjust =
        !context.arrowData &&
        align &&
        center !== arrowOffset &&
        reference[mainLength] / 2 - inset - arrowLength / 2 < 0;
      context.arrowData = { [main]: arrowOffset };
      if (adjust) {
        coords[main] += center - arrowOffset;
        context.keepCoords = true;
      }
    }
  },
});
