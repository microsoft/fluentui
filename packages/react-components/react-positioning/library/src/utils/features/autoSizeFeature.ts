import { getDimensions } from '../geometry/dimensions';
import { px } from '../geometry/domHelpers';
import { getAutoSizeDimensions } from '../normalizeAutoSize';
import { boundaryClip, boundaryOverflow, endOf, startOf } from './shared';
import type { PositioningFeature } from './types';

/**
 * Limits the size of the container to the space that is available in the overflow boundary (`autoSize`).
 * @internal
 */
export const autoSizeFeature: PositioningFeature = context => {
  const { options, setStyle } = context;
  const autoSize = getAutoSizeDimensions(options.autoSize);
  if (!autoSize.length) {
    return {};
  }
  for (const dimension of autoSize) {
    setStyle('box-sizing');
    setStyle(`max-${dimension}`);
    setStyle(dimension);
  }
  // The style reset above counts as one of the resets
  context.resets--;
  return {
    measure: measured => boundaryClip(measured, 'shift'),
    size: measured => {
      const { floating, side, align, alignsToStart, main, container, shifted, resetsLeft } = measured;
      const available = boundaryOverflow(measured, 'shift');
      for (const dimension of autoSize) {
        const axis = dimension === 'width' ? 'x' : 'y';
        const start = available[startOf(axis)];
        const end = available[endOf(axis)];
        const max = floating[dimension] - start - end;
        // Shifting on an axis makes the whole boundary available. Otherwise only the space from the anchored edge is:
        // the side facing away from the target on the cross axis; on the alignment axis the space after the aligned
        // edge, or twice the space of the tighter side around the center of a centered container. Without space (e.g. a
        // boundary narrower than its padding), the size is `0` rather than a negative value that CSS would reject.
        const size = Math.max(
          0,
          shifted?.[axis]
            ? max
            : Math.min(
                floating[dimension] -
                  (axis !== main ? available[side] : !align ? 2 * Math.max(start, end) : alignsToStart ? end : start),
                max,
              ),
        );
        setStyle('box-sizing', 'border-box');
        setStyle(`max-${dimension}`, px(size));
        if (floating[dimension] > size) {
          setStyle(dimension, px(size));
          const property = `overflow-${axis}`;
          if (!container.style.getPropertyValue(property)) {
            setStyle(property, 'auto');
          }
        }
      }
      const dimensions = getDimensions(container);
      if (resetsLeft && (floating.width !== dimensions.width || floating.height !== dimensions.height)) {
        measured.remeasure();
        return true;
      }
    },
  };
};
