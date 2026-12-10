'use client';

import * as React from 'react';

/**
 * Type of the closest Drawer, used to tell an OverlayDrawer, which owns its Dialog, apart from an InlineDrawer, which
 * may be rendered inside an unrelated Dialog.
 *
 * @internal
 */
export type DrawerType = 'overlay' | 'inline';

/**
 * @internal
 */
export type DrawerTypeContextValue = {
  type: DrawerType;
  /**
   * Registers the explicit id of a DrawerHeaderTitle heading, so an OverlayDrawer can name its Dialog with it.
   * Returns a function that unregisters the id.
   */
  registerTitleId?: (id: string) => () => void;
};

const DrawerTypeContext = React.createContext<DrawerTypeContextValue | undefined>(undefined);

/**
 * @internal
 */
export const inlineDrawerTypeContextValue: DrawerTypeContextValue = { type: 'inline' };

/**
 * @internal
 */
export const DrawerTypeProvider = DrawerTypeContext.Provider;

/**
 * @internal
 */
export const useDrawerTypeContext = (): DrawerTypeContextValue | undefined => React.useContext(DrawerTypeContext);
