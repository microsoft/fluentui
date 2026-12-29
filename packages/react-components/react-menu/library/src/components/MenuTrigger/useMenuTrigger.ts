'use client';

import { useARIAButtonProps } from '@fluentui/react-aria';
import { ArrowRight, ArrowLeft, Escape, ArrowDown } from '@fluentui/keyboard-keys';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { useFocusFinders } from '@fluentui/react-tabster';
import {
  applyTriggerPropsToChildren,
  getTriggerChild,
  getReactElementRef,
  isHTMLElement,
  mergeCallbacks,
  useEventCallback,
  useMergedRefs,
} from '@fluentui/react-utilities';
import * as React from 'react';

import type { MenuTriggerBaseProps, MenuTriggerProps, MenuTriggerState } from './MenuTrigger.types';
import { useMenuContext_unstable } from '../../contexts/menuContext';
import { useMenuListContext_unstable } from '../../contexts/menuListContext';
import { useIsSubmenu, useOnMenuSafeZoneTimeout } from '../../utils';

function noop() {
  // does nothing
}

/**
 * Create the state required to render MenuTrigger.
 * Clones the only child component and adds necessary event handling behaviours to open a popup menu.
 *
 * Composes with `useMenuTriggerBase_unstable` and supplies Tabster's `findFirstFocusable`
 * as the `focusFirst` callback so that submenu-trigger keyboard navigation honours
 * Tabster movers, focus traps, and other Tabster-managed state. Also wires up safe-zone handling:
 * when the safe zone times out over a submenu trigger, the next `mouseover` opens it without a hover delay.
 *
 * @param props - props from this instance of MenuTrigger
 */
export const useMenuTrigger_unstable = (props: MenuTriggerProps): MenuTriggerState => {
  const menuPopoverRef = useMenuContext_unstable(context => context.menuPopoverRef);

  const { findFirstFocusable } = useFocusFinders();

  const focusFirst = React.useCallback(() => {
    const firstFocusable = findFirstFocusable(menuPopoverRef.current);
    firstFocusable?.focus();
  }, [findFirstFocusable, menuPopoverRef]);

  const isSubmenu = useIsSubmenu();
  const openedViaSafeZoneRef = React.useRef(false);

  // Heads up!
  //
  // Handles an edge case where mouse movement over the menu trigger didn't happen as safe zone blocked pointer events,
  // but the cursor is already over the menu trigger.
  const safeZoneHandlerRef = useOnMenuSafeZoneTimeout(
    useEventCallback(() => {
      if (isSubmenu) {
        openedViaSafeZoneRef.current = true;
      }
    }),
  );

  const consumeOpenedViaSafeZone = () => {
    const openedViaSafeZone = openedViaSafeZoneRef.current;
    openedViaSafeZoneRef.current = false;
    return openedViaSafeZone;
  };

  return useMenuTriggerState({ ...props, focusFirst }, { ref: safeZoneHandlerRef, consumeOpenedViaSafeZone });
};

/**
 * Base hook for MenuTrigger component, produces state required to render the component.
 *
 * Headless: this hook does not import from `@fluentui/react-tabster` and does not
 * perform any focus discovery on its own. The submenu-already-open arrow-key path
 * delegates to the optional `options.focusFirst` callback, which lets consumers wire
 * up whichever focus-finding strategy fits their environment (Tabster, a native DOM
 * query, a virtual focus manager, etc.). When `focusFirst` is not provided that path
 * becomes a no-op.
 *
 * Safe-zone handling (opening a submenu when the safe zone times out over the trigger) lives in
 * `useMenuTrigger_unstable`, not in this hook, and neither hook dispatches `MENU_ENTER_EVENT`
 * (that `mouseover` dispatch lives in `useMenuPopover_unstable`).
 *
 * @public
 */
export const useMenuTriggerBase_unstable = (props: MenuTriggerBaseProps): MenuTriggerState =>
  useMenuTriggerState(props);

/**
 * Safe zone wiring supplied by `useMenuTrigger_unstable`. Kept out of `useMenuTriggerBase_unstable`
 * so that headless consumers don't bundle the safe zone listener.
 */
type MenuTriggerSafeZoneOptions = {
  ref: React.RefCallback<HTMLElement>;
  /** Returns whether the safe zone timed out over the trigger and resets that flag. */
  consumeOpenedViaSafeZone: () => boolean;
};

const useMenuTriggerState = (props: MenuTriggerBaseProps, safeZone?: MenuTriggerSafeZoneOptions): MenuTriggerState => {
  const { children, disableButtonEnhancement = false, focusFirst } = props;

  const triggerRef = useMenuContext_unstable(context => context.triggerRef);
  const setOpen = useMenuContext_unstable(context => context.setOpen);
  const open = useMenuContext_unstable(context => context.open);
  const triggerId = useMenuContext_unstable(context => context.triggerId);
  const openOnHover = useMenuContext_unstable(context => context.openOnHover);
  const openOnContext = useMenuContext_unstable(context => context.openOnContext);

  const isSubmenu = useIsSubmenu();
  const shouldOpenOnArrowRight = useMenuListContext_unstable(ctx => ctx.shouldOpenOnArrowRight ?? true);

  const openedWithKeyboardRef = React.useRef(false);
  const hasMouseMovedRef = React.useRef(false);

  const { dir } = useFluent();
  const OpenArrowKey = dir === 'ltr' ? ArrowRight : ArrowLeft;

  const child = getTriggerChild(children);

  const onContextMenu = (event: React.MouseEvent<HTMLButtonElement & HTMLAnchorElement & HTMLDivElement>) => {
    if (isTargetDisabled(event) || event.isDefaultPrevented()) {
      return;
    }

    if (openOnContext) {
      event.preventDefault();
      setOpen(event, { open: true, keyboard: false, type: 'menuTriggerContextMenu', event });
    }
  };

  const onClick = (event: React.MouseEvent<HTMLButtonElement & HTMLAnchorElement & HTMLDivElement>) => {
    if (isTargetDisabled(event)) {
      return;
    }

    if (!openOnContext) {
      setOpen(event, { open: !open, keyboard: openedWithKeyboardRef.current, type: 'menuTriggerClick', event });
      openedWithKeyboardRef.current = false;
    }
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement & HTMLAnchorElement & HTMLDivElement>) => {
    if (isTargetDisabled(event) || event.isDefaultPrevented()) {
      return;
    }

    const key = event.key;

    if (
      !openOnContext &&
      ((isSubmenu && shouldOpenOnArrowRight && key === OpenArrowKey) || (!isSubmenu && key === ArrowDown))
    ) {
      setOpen(event, { open: true, keyboard: true, type: 'menuTriggerKeyDown', event });
      if (!isSubmenu) {
        // The opening key must not scroll the newly focused menu item.
        event.preventDefault();
      }
    }

    if (key === Escape && !isSubmenu) {
      setOpen(event, { open: false, keyboard: true, type: 'menuTriggerKeyDown', event });
    }

    // if menu is already open, can't rely on effects to focus
    if (open && key === OpenArrowKey && isSubmenu && shouldOpenOnArrowRight) {
      focusFirst?.();
    }
  };

  const onMouseOver = (event: React.MouseEvent<HTMLButtonElement & HTMLAnchorElement & HTMLDivElement>) => {
    if (isTargetDisabled(event)) {
      return;
    }

    if (openOnHover) {
      if (hasMouseMovedRef.current) {
        setOpen(event, { open: true, keyboard: false, type: 'menuTriggerMouseEnter', event });
      } else if (safeZone?.consumeOpenedViaSafeZone()) {
        setOpen(event, { open: true, keyboard: false, ignoreHoverDelay: true, type: 'menuTriggerMouseEnter', event });
      }
    }
  };

  // Opening a menu when a mouse hasn't moved and just entering the trigger is a bad a11y experience
  // First time open the mouse using mousemove and then continue with mouseenter
  // Only use once to determine that the user is using the mouse since it is an expensive event to handle
  const onMouseMove = (event: React.MouseEvent<HTMLButtonElement & HTMLAnchorElement & HTMLDivElement>) => {
    if (isTargetDisabled(event)) {
      return;
    }
    if (openOnHover && !hasMouseMovedRef.current) {
      setOpen(event, { open: true, keyboard: false, type: 'menuTriggerMouseMove', event });
      hasMouseMovedRef.current = true;
    }
  };

  const onMouseLeave = (event: React.MouseEvent<HTMLButtonElement & HTMLAnchorElement & HTMLDivElement>) => {
    if (isTargetDisabled(event)) {
      return;
    }
    if (openOnHover) {
      setOpen(event, { open: false, keyboard: false, type: 'menuTriggerMouseLeave', event });
    }
  };

  const contextMenuProps = {
    id: triggerId,
    ...child?.props,
    ref: useMergedRefs(triggerRef, getReactElementRef(child), safeZone?.ref),
    onMouseEnter: useEventCallback(child?.props.onMouseEnter ?? noop),
    onMouseLeave: useEventCallback(mergeCallbacks(child?.props.onMouseLeave, onMouseLeave)),
    onContextMenu: useEventCallback(mergeCallbacks(child?.props.onContextMenu, onContextMenu)),
    // eslint-disable-next-line react-hooks/refs
    onMouseMove: useEventCallback(mergeCallbacks(child?.props.onMouseMove, onMouseMove)),
    // eslint-disable-next-line react-hooks/refs
    onMouseOver: useEventCallback(mergeCallbacks(child?.props.onMouseOver, onMouseOver)),
  };

  const triggerChildProps = {
    'aria-haspopup': 'menu',
    'aria-expanded': !open && !isSubmenu ? undefined : open,
    ...contextMenuProps,
    // eslint-disable-next-line react-hooks/refs
    onClick: useEventCallback(mergeCallbacks(child?.props.onClick, onClick)),
    onKeyDown: useEventCallback(mergeCallbacks(child?.props.onKeyDown, onKeyDown)),
  } as const;

  const ariaButtonTriggerChildProps = useARIAButtonProps(
    child?.type === 'button' || child?.type === 'a' ? child.type : 'div',
    triggerChildProps,
  );

  return {
    isSubmenu,
    children: applyTriggerPropsToChildren(
      children,
      openOnContext ? contextMenuProps : disableButtonEnhancement ? triggerChildProps : ariaButtonTriggerChildProps,
    ),
  };
};

const isTargetDisabled = (event: React.SyntheticEvent | Event) => {
  const isDisabled = (el: HTMLElement) =>
    el.hasAttribute('disabled') || (el.hasAttribute('aria-disabled') && el.getAttribute('aria-disabled') === 'true');
  if (isHTMLElement(event.target) && isDisabled(event.target)) {
    return true;
  }

  return isHTMLElement(event.currentTarget) && isDisabled(event.currentTarget);
};
