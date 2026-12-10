'use client';

import * as React from 'react';
import type { JSXElement } from '@fluentui/react-utilities';
import { slot } from '@fluentui/react-utilities';

import { Dialog, DialogSurface } from '../../Dialog';
import { toDataAttributeValue } from '../../../utils';
import type { DrawerTypeContextValue } from '../drawerTypeContext';
import type { OverlayDrawerProps, OverlayDrawerState } from './OverlayDrawer.types';

/**
 * @internal
 */
export type OverlayDrawerInternalState = OverlayDrawerState & {
  drawerTypeContextValue?: DrawerTypeContextValue;
};

/**
 * Returns the state for an OverlayDrawer component, given its props and ref.
 */
export const useOverlayDrawer = (props: OverlayDrawerProps, ref: React.Ref<HTMLDialogElement>): OverlayDrawerState => {
  const {
    open = false,
    position = 'start',
    unmountOnClose = true,
    modalType = 'modal',
    onOpenChange,
    ...rootProps
  } = props;

  // The Dialog names its surface with its own title id, a DrawerHeaderTitle with an explicit heading id registers it
  // so the surface is labelled by the element that actually exists.
  const [titleId, setTitleId] = React.useState<string | undefined>(undefined);
  const registerTitleId = React.useCallback((id: string) => {
    setTitleId(id);

    return () => setTitleId(current => (current === id ? undefined : current));
  }, []);
  const drawerTypeContextValue = React.useMemo<DrawerTypeContextValue>(
    () => ({ type: 'overlay', registerTitleId }),
    [registerTitleId],
  );
  // An empty or `undefined` `aria-label`/`aria-labelledby` is not a consumer label (matching the DialogSurface), so it
  // overrides neither the registered title id nor the default label of the DialogSurface.
  const { 'aria-labelledby': consumerLabelledBy, ...surfaceProps } = rootProps;
  const hasConsumerLabel = Boolean(surfaceProps['aria-label'] || consumerLabelledBy);
  const labelledBy = hasConsumerLabel ? consumerLabelledBy : titleId;

  const root = slot.always(
    {
      ...surfaceProps,
      ...(labelledBy !== undefined && { 'aria-labelledby': labelledBy }),
      'data-open': toDataAttributeValue(open),
      'data-position': position,
      ref,
    },
    {
      elementType: DialogSurface,
    },
  );

  const dialog = slot.always(
    {
      open,
      onOpenChange,
      modalType,
      unmountOnClose,
      /**
       * children is not needed here because we construct the children in the render function,
       * but it's required by DialogProps
       */
      children: null as unknown as JSXElement,
    },
    {
      elementType: Dialog,
    },
  );

  const state: OverlayDrawerInternalState = {
    components: {
      root: DialogSurface,
      dialog: Dialog,
    },
    root,
    dialog,
    modalType,
    onOpenChange,
    open,
    position,
    unmountOnClose,
    drawerTypeContextValue,
  };

  return state;
};
