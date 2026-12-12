import * as React from 'react';
import type { DrawerContextValue } from '@fluentui/react-drawer';
import { renderOverlayDrawer_unstable } from '@fluentui/react-drawer';
import type { JSXElement } from '@fluentui/react-utilities';

import { DrawerTypeProvider, type DrawerTypeContextValue } from '../drawerTypeContext';
import type { OverlayDrawerState } from './OverlayDrawer.types';
import type { OverlayDrawerInternalState } from './useOverlayDrawer';

const renderOverlayDrawerBase = renderOverlayDrawer_unstable as unknown as (
  state: OverlayDrawerState,
  contextValue: DrawerContextValue,
) => JSXElement;

// The OverlayDrawerSurface provides the title id and registration of its Dialog. The value of `useOverlayDrawer` only
// applies to a root slot render function that replaces the OverlayDrawerSurface. Either keeps the type of an enclosing
// InlineDrawer from reaching the OverlayDrawer content.
const overlayDrawerTypeContextValue: DrawerTypeContextValue = { type: 'overlay' };

/**
 * Renders the final JSX of the OverlayDrawer component, given the state.
 */
export const renderOverlayDrawer = (state: OverlayDrawerState, contextValue: DrawerContextValue): JSXElement => (
  <DrawerTypeProvider
    value={(state as OverlayDrawerInternalState).drawerTypeContextValue ?? overlayDrawerTypeContextValue}
  >
    {renderOverlayDrawerBase(state, contextValue)}
  </DrawerTypeProvider>
);
