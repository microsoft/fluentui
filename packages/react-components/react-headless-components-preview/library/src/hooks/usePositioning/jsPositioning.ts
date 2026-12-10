'use client';

import * as React from 'react';
import { useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import {
  arrowFeature,
  autoSizeFeature,
  coverTargetFeature,
  createComputePosition,
  createPositionManagerBase,
  flipFeature,
  hideFeature,
  matchTargetSizeFeature,
  POSITIONING_PLACEMENT_ATTRIBUTE,
  shiftFeature,
  toPhysicalPlacement,
} from '@fluentui/react-positioning';
import type {
  PositioningFeature,
  PositioningOptions,
  PositioningProps,
  PositionManagerBaseOptions,
} from '@fluentui/react-positioning';
import type { UsePositioningReturn } from './types';
import type {
  PositioningEngineConfig,
  PositioningJsFallback,
  PositioningMeasurePlugin,
  PositioningPluginContext,
  PositioningPluginInstance,
} from './PositioningEngineContext';
import { usePositioning } from './usePositioning';
import { createPlacementMeasure } from './utils/measurePlacement';
import { fromFloatingPlacement } from './utils/fromFloatingPlacement';
import { snapshot } from './utils/snapshot';

/** The features that the JavaScript fallback uses by default: it flips and shifts the container into its boundary */
export const corePositioningFeatures: readonly PositioningFeature[] = [flipFeature, shiftFeature];

/** All features of `@fluentui/react-positioning`, with which the JavaScript fallback positions as `usePositioning()` of v9 */
export const allPositioningFeatures: readonly PositioningFeature[] = [
  matchTargetSizeFeature,
  coverTargetFeature,
  flipFeature,
  shiftFeature,
  autoSizeFeature,
  hideFeature,
  arrowFeature,
];

/**
 * Starts a position manager whose attributes are recorded when they are written: it updates `data-placement` with the
 * placement attribute, before it dispatches the completion that the listeners (e.g. the `onPositioningEnd` callback of
 * `usePositioning()`) read it in.
 */
const start = (
  context: PositioningPluginContext,
  manager: Pick<PositionManagerBaseOptions, 'compute' | 'measure'>,
): PositioningPluginInstance => {
  const { container, target, arrow, strategy, options, isRtl, setStyle, setPlacement, setAttribute } = context;
  return createPositionManagerBase({
    container,
    target,
    arrow,
    strategy,
    options,
    isRtl,
    placement: toPhysicalPlacement(options.align, options.position, isRtl),
    setStyle,
    setAttribute: (_, name, value) => {
      setAttribute(name, value);
      if (name === POSITIONING_PLACEMENT_ATTRIBUTE && value !== null) {
        setPlacement(
          fromFloatingPlacement(
            value as Parameters<typeof fromFloatingPlacement>[0],
            container.ownerDocument.defaultView?.getComputedStyle(container).direction === 'rtl',
          ),
        );
      }
    },
    ...manager,
  });
};

export interface JsPositioningFallbackConfig {
  /**
   * The features of the JavaScript positioning, only these are bundled: e.g. `arrowFeature` for an arrow,
   * `autoSizeFeature` for `autoSize` or `hideFeature` for the visibility attributes
   * @default corePositioningFeatures
   */
  features?: readonly PositioningFeature[];
}

/**
 * Creates the JavaScript fallback of `usePositioning()`, which positions with the position manager of
 * `@fluentui/react-positioning` when CSS anchor positioning isn't supported or can't express the options. By default
 * it only flips and shifts (`corePositioningFeatures`), `allPositioningFeatures` positions as `usePositioning()` of v9.
 */
export const createJsPositioningFallback = ({
  features = corePositioningFeatures,
}: JsPositioningFallbackConfig = {}): PositioningJsFallback => {
  const compute = createComputePosition(features);
  return context => start(context, { compute });
};

/**
 * Measures the placement and the visibility of a container that CSS anchor positioning positions, on scroll, resize
 * and `updatePosition()`: it updates `data-placement` with the fallback that CSS applied, writes the visibility
 * attributes and dispatches `fui-positioningend`, which calls `onPositioningEnd`.
 */
export const measurePlacementPlugin: PositioningMeasurePlugin = context =>
  start(context, {
    measure: createPlacementMeasure(context.container, context.target, {
      ...context.options,
      mainAxis: context.mainAxis,
      crossAxis: context.crossAxis,
      strategy: context.strategy,
    }),
  });

let fullFallback: PositioningJsFallback | undefined;

/**
 * All the opt-in parts of `usePositioning()`, with which it positions as `usePositioning()` of v9:
 * `<PositioningEngineProvider {...createFullPositioningEngine()}>`. Every call returns a new configuration of the same
 * plugins, so that changing one doesn't change the others and the plugins don't position the container again.
 */
export const createFullPositioningEngine = (): PositioningEngineConfig => ({
  fallback: (fullFallback ??= createJsPositioningFallback({ features: allPositioningFeatures })),
  measurePlacement: measurePlacementPlugin,
  snapshot,
});

/**
 * Positions an element next to a target in JavaScript, with the passed features (`corePositioningFeatures` by
 * default), also when CSS anchor positioning could position it.
 */
export function useJsPositioning(
  options: PositioningProps & PositioningOptions,
  config: JsPositioningFallbackConfig = {},
): UsePositioningReturn {
  const features = config.features ?? corePositioningFeatures;
  // A new array of the same features (e.g. an inline array) keeps the fallback, which would otherwise position the
  // container again. Cached without a state update, which would render again on every render of new feature functions.
  // A render only reads the committed entry: a render that isn't committed (e.g. an interrupted transition) doesn't
  // replace the fallback of the committed one.
  const cacheRef = React.useRef<
    { features: readonly PositioningFeature[]; fallback: PositioningJsFallback } | undefined
  >(undefined);
  /* eslint-disable react-hooks/refs -- only the committed entry is read during render, the layout effect writes it */
  const committed = cacheRef.current;
  const entry =
    committed &&
    committed.features.length === features.length &&
    committed.features.every((feature, index) => feature === features[index])
      ? committed
      : { features, fallback: createJsPositioningFallback({ features }) };
  useIsomorphicLayoutEffect(() => {
    cacheRef.current = entry;
  });

  return usePositioning({
    ...options,
    engine: { fallback: entry.fallback, measurePlacement: undefined, snapshot, forceFallback: true },
  });
  /* eslint-enable react-hooks/refs */
}

/**
 * Positions an element next to a target with CSS anchor positioning, and with all the opt-in parts: the JavaScript
 * fallback with all features, the placement measurement and the precise restore of the styles, as `usePositioning()`
 * of v9 does.
 */
export function usePositioningWithFallback(options: PositioningProps & PositioningOptions): UsePositioningReturn {
  return usePositioning({ ...options, engine: createFullPositioningEngine() });
}
