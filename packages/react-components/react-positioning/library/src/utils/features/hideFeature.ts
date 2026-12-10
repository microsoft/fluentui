import type { PositioningRect, SideObject } from '../../types';
import { getRoot } from '../geometry/domHelpers';
import { clipElement, SIDES } from './shared';
import type { ComputePositionMeasureContext, PositioningFeature } from './types';

const visibilityClip = (context: ComputePositionMeasureContext) =>
  (context.clips.visibility ??= clipElement(context, context.referenceElement));

/**
 * Computes whether the container escaped the clipping boundary of the target (`escaped`), whether the target is
 * hidden (`referenceHidden`), and whether the container crosses the top or bottom clipping edge (`intersecting`).
 * Without it these flags stay `false`.
 * @internal
 */
export const hideFeature: PositioningFeature = () => {
  let intersectionOverflow!: SideObject;
  return {
    measure: visibilityClip,
    hide: context => {
      intersectionOverflow = context.overflow(visibilityClip(context));
    },
    result: (context, result) => {
      const { reference, floating, overflow, container } = context;
      const clip = visibilityClip(context);
      // Only an arrow adjustment on the last permitted pass changes the coordinates between intersection and hide.
      const hideOverflow = context.keepCoords ? overflow(clip) : intersectionOverflow;
      const { clientWidth, clientHeight } = getRoot(container);
      // Visibility can't be determined without a layout viewport (e.g. in jsdom), nothing is visible in an empty clip
      const isHidden = (values: SideObject, box: PositioningRect) =>
        !!(clientWidth || clientHeight) &&
        (clip.width <= 0 ||
          clip.height <= 0 ||
          SIDES.some((side, index) => values[side] >= box[index % 2 ? 'width' : 'height']));
      result.referenceHidden = isHidden(overflow(clip, reference), reference);
      result.escaped = isHidden(hideOverflow, floating);
      result.intersecting = [intersectionOverflow.top, intersectionOverflow.bottom].some(
        value => value > 0 && value < floating.height,
      );
    },
  };
};
