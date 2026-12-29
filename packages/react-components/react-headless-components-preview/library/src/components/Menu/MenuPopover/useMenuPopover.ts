'use client';

import type * as React from 'react';
import { Escape } from '@fluentui/keyboard-keys';
import { useMenuPopoverBase_unstable } from '@fluentui/react-menu';
import type { MenuPopoverProps, MenuPopoverState } from '@fluentui/react-menu';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { useEventCallback } from '@fluentui/react-utilities';
import { useMenuContext } from '../menuContext';
import { provideTopLayerParent, useLayerOpenState } from '../../../hooks/top-layer';
import { findEscapeOwnerAbove } from '../../../hooks/top-layer/escapeStack';

const MENU_ITEM_SELECTOR =
  ':is([role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]):not([aria-disabled="true"])';

export const useMenuPopover = (props: MenuPopoverProps, ref: React.Ref<HTMLElement>): MenuPopoverState => {
  const baseState = useMenuPopoverBase_unstable(props, ref);

  const state: MenuPopoverState = {
    ...baseState,
    root: { popover: 'auto', ...baseState.root } as MenuPopoverState['root'],
  };

  const open = useMenuContext(ctx => ctx.open);
  const setOpen = useMenuContext(ctx => ctx.setOpen);
  const menuPopoverRef = useMenuContext(ctx => ctx.menuPopoverRef);
  const { targetDocument } = useFluent();

  // The base closes the menu on Escape. Leave an Escape to a newer layer above the menu instead, like a tooltip on one of
  // its items, so it closes first; the next Escape closes the menu.
  const baseOnKeyDown = baseState.root.onKeyDown;
  state.root.onKeyDown = useEventCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    const menuPopover = menuPopoverRef.current;
    if (
      event.key === Escape &&
      !event.isDefaultPrevented() &&
      targetDocument &&
      menuPopover &&
      findEscapeOwnerAbove(targetDocument, event.nativeEvent, menuPopover)
    ) {
      props.onKeyDown?.(event);
      return;
    }
    baseOnKeyDown?.(event);
  });

  // Rendered while open or closing (`useMenu`, `useLayerPresence`); `useMenu` restores focus. Once shown, the first enabled item takes focus and `focusgroup` is
  // re-applied, so the polyfill sees the visible items.
  const topLayerParent = useLayerOpenState(menuPopoverRef as React.RefObject<HTMLElement | null>, {
    open,
    mode: 'auto',
    onShow: element => {
      const menuListEl = element.querySelector<HTMLElement>('[focusgroup]');
      menuListEl?.setAttribute('focusgroup', menuListEl.getAttribute('focusgroup') ?? '');
      element.querySelector<HTMLElement>(MENU_ITEM_SELECTOR)?.focus();
    },
    onOpenChange: (nextOpen, { event }) => {
      if (!nextOpen) {
        setOpen(event as unknown as MouseEvent, {
          open: false,
          type: 'clickOutside',
          event: event as unknown as MouseEvent,
        });
      }
    },
  });
  provideTopLayerParent(state.root, topLayerParent);

  return state;
};
