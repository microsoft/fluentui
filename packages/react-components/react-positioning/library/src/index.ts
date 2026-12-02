export { createVirtualElementFromClick } from './createVirtualElementFromClick';
export { usePositioningSlideDirection } from './usePositioningSlideDirection';
export {
  DATA_POSITIONING_ESCAPED,
  DATA_POSITIONING_HIDDEN,
  DATA_POSITIONING_INTERSECTING,
  DATA_POSITIONING_PLACEMENT,
  POSITIONING_END_EVENT,
  POSITIONING_OPTION_KEYS,
  POSITIONING_SLIDE_DIRECTION_VAR_X,
  POSITIONING_SLIDE_DIRECTION_VAR_Y,
} from './constants';
export { createArrowHeightStyles, createArrowStyles } from './createArrowStyles';
// eslint-disable-next-line @typescript-eslint/no-deprecated
export { createSlideStyles } from './createSlideStyles';
export type { CreateArrowStylesOptions } from './createArrowStyles';

export { PositioningConfigurationProvider, usePositioningConfiguration } from './PositioningConfigurationContext';

export { usePositioning } from './usePositioning';
export { createPositionManager } from './createPositionManager';
export type { PositionManagerOptions } from './createPositionManager';
export type { ComputePositionResult } from './utils/computePosition';
export { getClippingRect, getScrollAncestors } from './utils/domGeometry';
export { fromPhysicalPlacement } from './utils/fromPhysicalPlacement';
export { toPhysicalPlacement } from './utils/toPhysicalPlacement';
export { useCallbackRef } from './utils/useCallbackRef';
export { usePositioningMouseTarget } from './usePositioningMouseTarget';
export { useSafeZoneArea } from './hooks/useSafeZoneArea/useSafeZoneArea';
export type { UseSafeZoneOptions } from './hooks/useSafeZoneArea/useSafeZoneArea';
export { resolvePositioningShorthand, mergeArrowOffset } from './utils/index';

export type {
  Alignment,
  AutoSize,
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  Boundary,
  Offset,
  OffsetFunction,
  OffsetFunctionParam,
  OffsetObject,
  OffsetShorthand,
  Position,
  PositioningBoundary,
  PositioningImperativeRef,
  PositioningProps,
  PositioningRect,
  PositioningShorthand,
  PositioningShorthandValue,
  PositioningVirtualElement,
  SetVirtualMouseTarget,
  PositioningConfigurationFn,
  PositioningConfigurationFnOptions,
  PositioningOptions,
  UsePositioningReturn,
} from './types';
