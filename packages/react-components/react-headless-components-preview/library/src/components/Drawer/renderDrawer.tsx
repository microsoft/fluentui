/** @jsxRuntime automatic */
/** @jsxImportSource @fluentui/react-jsx-runtime */

import { assertSlots } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import type { DrawerSlots, DrawerState } from './Drawer.types';

/**
 * Renders the final JSX of the Drawer component, given the state.
 */
export const renderDrawer = (state: DrawerState): JSXElement => {
  assertSlots<DrawerSlots>(state);

  return <state.root />;
};
