'use client';

import * as React from 'react';
import type { PositioningConfigurationFnOptions, PositioningShorthandValue } from '@fluentui/react-positioning';
import type { PositioningTarget } from './types';

/**
 * What `usePositioning()` passes to a positioning plugin: the committed elements and the resolved options.
 */
export interface PositioningPluginContext {
  container: HTMLElement;
  target: PositioningTarget;
  arrow: HTMLElement | null;
  /** The options in the format of `@fluentui/react-positioning`, after the `PositioningConfigurationProvider` */
  options: PositioningConfigurationFnOptions & Required<Pick<PositioningConfigurationFnOptions, 'position'>>;
  strategy: 'absolute' | 'fixed';
  isRtl: boolean;
  /** Writes an inline style of the container or the arrow, which is restored when the plugin stops */
  setStyle: (element: HTMLElement, property: string, value: string) => void;
  /** Writes the `data-placement` attribute of the container, which is restored when the plugin stops */
  setPlacement: (placement: PositioningShorthandValue) => void;
  /** Writes or (with `null`) removes an attribute of the container, which is restored when the plugin stops */
  setAttribute: (name: string, value: string | null) => void;
}

/**
 * The context of the placement measurement of a container that CSS anchor positioning positions.
 */
export interface PositioningMeasureContext extends PositioningPluginContext {
  target: HTMLElement;
  /** The main axis offset, the margin of the axis of the position */
  mainAxis: number;
  /** The cross axis offset, the margin of the other axis */
  crossAxis: number;
}

/**
 * A running positioning plugin: it updates on scroll and resize, `updatePosition()` updates it imperatively.
 */
export interface PositioningPluginInstance {
  updatePosition: () => void;
  dispose: () => void;
}

/**
 * Positions the container in JavaScript when CSS anchor positioning isn't supported or can't express the options,
 * created by `createJsPositioningFallback()` of `@fluentui/react-headless-components-preview/positioning-js`.
 */
export type PositioningJsFallback = (context: PositioningPluginContext) => PositioningPluginInstance;

/**
 * Measures the placement and the visibility of a container that CSS anchor positioning positions, and dispatches
 * `fui-positioningend`: `measurePlacementPlugin` of `@fluentui/react-headless-components-preview/positioning-js`.
 */
export type PositioningMeasurePlugin = (context: PositioningMeasureContext) => PositioningPluginInstance;

/**
 * Records what is written to an element, the inline declarations or (with `attributes`) the attributes, and restores
 * what is still as it was last written: `snapshot` of `@fluentui/react-headless-components-preview/positioning-js`.
 */
export type PositioningSnapshotPlugin = (
  element: HTMLElement,
  attributes?: boolean,
) => [record: <T>(names: string[], write: () => T) => T, restore: () => void];

/**
 * The opt-in parts of `usePositioning()`. Without them it only positions with CSS anchor positioning, and its cleanup
 * removes what it wrote.
 */
export interface PositioningEngineConfig {
  /** Positions in JavaScript when CSS anchor positioning isn't supported or can't express the options */
  fallback?: PositioningJsFallback;
  /**
   * Measures the placement of a container that CSS positions: it updates `data-placement` with the fallback that CSS
   * applied, writes the visibility attributes, and calls `onPositioningEnd`
   */
  measurePlacement?: PositioningMeasurePlugin;
  /** Restores the styles and attributes that the container had, keeping what a consumer changed since */
  snapshot?: PositioningSnapshotPlugin;
  /** Always positions with the `fallback`, also when CSS anchor positioning could position the container */
  forceFallback?: boolean;
}

const PositioningEngineContext = React.createContext<PositioningEngineConfig | undefined>(undefined);

const EMPTY_ENGINE: PositioningEngineConfig = {};

/**
 * The opt-in parts of `usePositioning()` that a `PositioningEngineProvider` provides.
 */
export const usePositioningEngine = (): PositioningEngineConfig =>
  React.useContext(PositioningEngineContext) ?? EMPTY_ENGINE;

export type PositioningEngineProviderProps = PositioningEngineConfig & { children?: React.ReactNode };

/**
 * Provides the opt-in parts of `usePositioning()` to the components in it, e.g. all of them with
 * `<PositioningEngineProvider {...createFullPositioningEngine()}>`.
 */
export const PositioningEngineProvider = ({
  children,
  fallback,
  measurePlacement,
  snapshot,
  forceFallback,
}: PositioningEngineProviderProps): React.ReactElement => {
  const value = React.useMemo(
    () => ({ fallback, measurePlacement, snapshot, forceFallback }),
    [fallback, measurePlacement, snapshot, forceFallback],
  );
  return React.createElement(PositioningEngineContext.Provider, { value }, children);
};
