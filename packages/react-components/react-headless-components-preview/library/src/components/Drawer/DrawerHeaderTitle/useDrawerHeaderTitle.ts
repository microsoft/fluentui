'use client';

import type * as React from 'react';
import { useDrawerHeaderTitle_unstable } from '@fluentui/react-drawer';
import { slot, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';

import { useDialogContext } from '../../Dialog';
import { useDrawerTypeContext } from '../drawerTypeContext';
import type { DrawerHeaderTitleProps, DrawerHeaderTitleState } from './DrawerHeaderTitle.types';

/**
 * Returns the state for a DrawerHeaderTitle component, given its props and ref.
 */
export const useDrawerHeaderTitle = (
  props: DrawerHeaderTitleProps,
  ref: React.Ref<HTMLDivElement>,
): DrawerHeaderTitleState => {
  const state = useDrawerHeaderTitle_unstable(props, ref);
  const { dialogTitleId } = useDialogContext();
  const drawerTypeContext = useDrawerTypeContext();
  // A Dialog nested in the OverlayDrawer has its own title id: its DrawerHeaderTitle names neither the OverlayDrawer nor
  // (by reusing that title id) the nested Dialog, which would duplicate the id of the nested Dialog's own title.
  const isOverlay =
    drawerTypeContext?.type === 'overlay' &&
    (!drawerTypeContext.dialogTitleId || drawerTypeContext.dialogTitleId === dialogTitleId);
  const registerTitleId = drawerTypeContext?.registerTitleId;
  const explicitHeadingId = state.heading ? slot.resolveShorthand(props.heading)?.id : undefined;

  // An explicit heading id replaces the Dialog title id, so the OverlayDrawer must be labelled by it instead. The
  // OverlayDrawer applies registrations from this layout effect before it shows its Dialog and moves focus into it.
  useIsomorphicLayoutEffect(() => {
    if (isOverlay && explicitHeadingId && registerTitleId) {
      return registerTitleId(explicitHeadingId);
    }
  }, [isOverlay, explicitHeadingId, registerTitleId]);

  if (state.heading) {
    // Only an OverlayDrawer owns the Dialog it is rendered in. An InlineDrawer inside an unrelated Dialog must not
    // reuse that Dialog's title id, which would duplicate the id of the Dialog's own title.
    // eslint-disable-next-line react-hooks/immutability
    state.heading.id = explicitHeadingId ?? (isOverlay && dialogTitleId ? dialogTitleId : undefined);
  }

  return state;
};
