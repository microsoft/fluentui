'use client';

import * as React from 'react';
import type { PositioningConfigurationFn } from './types';

// ---

const DEFAULT_CONFIGURATION: PositioningConfigurationFn = ({ options }) => {
  return options;
};

// ---

const PositioningConfigurationContext = React.createContext<PositioningConfigurationFn | undefined>(undefined);

/**
 * A context provider for the positioning configuration.
 *
 * Accepts a function that takes the positioning options and returns them modified.
 */
export const PositioningConfigurationProvider = PositioningConfigurationContext.Provider;

/**
 * Returns the positioning configuration function of the closest `PositioningConfigurationProvider`.
 *
 * @internal
 */
export const usePositioningConfiguration = (): PositioningConfigurationFn => {
  return React.useContext(PositioningConfigurationContext) || DEFAULT_CONFIGURATION;
};
