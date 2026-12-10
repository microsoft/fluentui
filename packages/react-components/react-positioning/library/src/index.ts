export { createVirtualElementFromClick } from './createVirtualElementFromClick';
export { usePositioningSlideDirection } from './usePositioningSlideDirection';
export {
  DATA_POSITIONING_ESCAPED as POSITIONING_ESCAPED_ATTRIBUTE,
  DATA_POSITIONING_HIDDEN as POSITIONING_HIDDEN_ATTRIBUTE,
  DATA_POSITIONING_INTERSECTING as POSITIONING_INTERSECTING_ATTRIBUTE,
  DATA_POSITIONING_PLACEMENT as POSITIONING_PLACEMENT_ATTRIBUTE,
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
export { createPositionManagerBase } from './createPositionManagerBase';
export type { PositionManagerBaseOptions } from './createPositionManagerBase';
export { createComputePosition } from './utils/createComputePosition';
export type {
  ComputePositionContext,
  ComputePositionFn,
  ComputePositionMeasureContext,
  ComputePositionOptions,
  ComputePositionSetupContext,
  PositioningFeature,
  PositioningFeatureHooks,
  PositioningPhaseHook,
} from './utils/features/types';
export { arrowFeature } from './utils/features/arrowFeature';
export { autoSizeFeature } from './utils/features/autoSizeFeature';
export { coverTargetFeature } from './utils/features/coverTargetFeature';
export { flipFeature } from './utils/features/flipFeature';
export { hideFeature } from './utils/features/hideFeature';
export { matchTargetSizeFeature } from './utils/features/matchTargetSizeFeature';
export { shiftFeature } from './utils/features/shiftFeature';
export { getClippingRect } from './utils/domGeometry';
export { fromPhysicalPlacement } from './utils/fromPhysicalPlacement';
export { toPhysicalPlacement } from './utils/toPhysicalPlacement';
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
