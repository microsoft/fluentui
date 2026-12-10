// Named imports only - a namespace import keeps every export name as a string property in the minified output,
// which no consumer ships, and inflates the measured size.
import {
  allPositioningFeatures,
  arrowFeature,
  autoSizeFeature,
  corePositioningFeatures,
  coverTargetFeature,
  createFullPositioningEngine,
  createJsPositioningFallback,
  createPlacementMeasure,
  flipFeature,
  hideFeature,
  matchTargetSizeFeature,
  measurePlacementPlugin,
  shiftFeature,
  snapshot,
  useJsPositioning,
  usePositioningWithFallback,
} from '@fluentui/react-headless-components-preview/positioning-js';

console.log(
  allPositioningFeatures,
  arrowFeature,
  autoSizeFeature,
  corePositioningFeatures,
  coverTargetFeature,
  createFullPositioningEngine,
  createJsPositioningFallback,
  createPlacementMeasure,
  flipFeature,
  hideFeature,
  matchTargetSizeFeature,
  measurePlacementPlugin,
  shiftFeature,
  snapshot,
  useJsPositioning,
  usePositioningWithFallback,
);

export default {
  name: '@fluentui/react-headless-components-preview/positioning-js',
};
