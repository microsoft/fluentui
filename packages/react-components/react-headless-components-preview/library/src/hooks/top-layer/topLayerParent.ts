'use client';

import * as React from 'react';

/**
 * The top-layer element a layer is rendered in, in the React tree, so portals count: a nested layer is shown only once
 * its parent is, as the browser stacks each element above the ones shown before it. React runs layout effects children
 * first, so without this a nested layer opened in the same commit as its parent would be shown first and end up below
 * it, e.g. a tooltip or a dialog inside a dialog that opens with them.
 */
export type TopLayerParent = {
  /**
   * Whether the parent is open but not shown yet.
   */
  isPending: () => boolean;
  /**
   * Runs `show` once the parent is shown; returns its cancellation.
   */
  defer: (show: () => void) => () => void;
};

const TopLayerParentContext = React.createContext<TopLayerParent | undefined>(undefined);

export const useTopLayerParent = (): TopLayerParent | undefined => React.useContext(TopLayerParentContext);

/**
 * Makes `parent` the top-layer parent of the layers in `children`.
 */
export const withTopLayerParent = (parent: TopLayerParent, children: React.ReactNode): React.ReactElement =>
  React.createElement(TopLayerParentContext.Provider, { value: parent }, children);

/**
 * Sets the children of `slotProps`, the top-layer element, to be rendered with `parent` as their top-layer parent.
 */
export const provideTopLayerParent = (
  slotProps: { children?: React.ReactNode } | undefined,
  parent: TopLayerParent,
): void => {
  if (slotProps) {
    slotProps.children = withTopLayerParent(parent, slotProps.children);
  }
};
