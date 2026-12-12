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
   * The title id of the Dialog an OverlayDrawer owns. A DrawerHeaderTitle rendered in another Dialog, e.g. one nested
   * in the OverlayDrawer, has a different title id and does not belong to the OverlayDrawer.
   */
  dialogTitleId?: string;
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

/**
 * A registered heading id. Entries are removed by identity, so duplicate ids are unregistered one at a time.
 */
type TitleEntry = { id: string };

/**
 * Tracks the explicit heading ids registered by the mounted DrawerHeaderTitles of an OverlayDrawer, the latest
 * registration names the OverlayDrawer.
 *
 * @internal
 */
export const useTitleIdRegistry = (): {
  /** The latest registered id as of the last render. */
  titleId: string | undefined;
  registerTitleId: (id: string) => () => void;
  /** The latest registered id right now, including registrations the next render has not caught up with yet. */
  getLatestTitleId: () => string | undefined;
} => {
  const entriesRef = React.useRef<TitleEntry[]>([]);
  const [titleId, setTitleId] = React.useState<string | undefined>(undefined);
  const registerTitleId = React.useCallback((id: string) => {
    const entries = entriesRef.current;
    const entry: TitleEntry = { id };

    entries.push(entry);
    setTitleId(id);

    return () => {
      const index = entries.indexOf(entry);
      if (index !== -1) {
        entries.splice(index, 1);
      }
      setTitleId(entries[entries.length - 1]?.id);
    };
  }, []);
  const getLatestTitleId = React.useCallback(() => {
    const entries = entriesRef.current;

    return entries[entries.length - 1]?.id;
  }, []);

  return { titleId, registerTitleId, getLatestTitleId };
};
