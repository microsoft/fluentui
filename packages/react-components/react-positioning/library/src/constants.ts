import type { PositioningOptions } from './types';

/** @internal */
export const DATA_POSITIONING_INTERSECTING = 'data-popper-is-intersecting';
/** @internal */
export const DATA_POSITIONING_ESCAPED = 'data-popper-escaped';
/** @internal */
export const DATA_POSITIONING_HIDDEN = 'data-popper-reference-hidden';
/** @internal */
export const DATA_POSITIONING_PLACEMENT = 'data-popper-placement';
/**
 * The event that a position manager dispatches on the container once it positioned it
 *
 * @internal
 */
export const POSITIONING_END_EVENT = 'fui-positioningend';

/**
 * CSS custom properties used to encode the slide direction for positioning-aware enter animations.
 * Set at runtime by `usePositioningSlideDirection` and registered via the CSS
 * `registerProperty()` API so browsers can interpolate them as `<length>` values.
 */
export const POSITIONING_SLIDE_DIRECTION_VAR_X = '--fui-positioning-slide-direction-x';
export const POSITIONING_SLIDE_DIRECTION_VAR_Y = '--fui-positioning-slide-direction-y';

/**
 * The options passed to the positioning configuration. Callbacks and refs are intentionally absent so that rerenders
 * that only change them do not recreate the position manager.
 *
 * @internal
 */
export const POSITIONING_OPTION_KEYS = (
  'align arrowPadding autoSize coverTarget disableUpdateOnResize fallbackPositions flipBoundary flipBoundaryPadding ' +
  'matchTargetSize offset overflowBoundary overflowBoundaryPadding pinned position shiftToCoverTarget strategy ' +
  'unstable_disableTether useTransform'
).split(' ') as (keyof PositioningOptions)[];
