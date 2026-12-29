'use client';

import { ArrowLeft, Tab, ArrowRight, Escape } from '@fluentui/keyboard-keys';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { useMotionForwardedRef } from '@fluentui/react-motion';
import {
  useRestoreFocusSource,
  useTabsterAttributes,
  useMergedTabsterAttributes_unstable,
} from '@fluentui/react-tabster';
import { useEventCallback, useMergedRefs, slot, useTimeout } from '@fluentui/react-utilities';
import * as React from 'react';

import { useMenuContext_unstable } from '../../contexts/menuContext';
import { useMenuListContext_unstable } from '../../contexts/menuListContext';
import { dispatchMenuEnterEvent, useIsSubmenu } from '../../utils/index';
import type { MenuPopoverProps, MenuPopoverState } from './MenuPopover.types';

/**
 * Base hook for MenuPopover, produces state required to render the component.
 *
 * Does not invoke `@fluentui/react-tabster` focus-restoration or
 * `@fluentui/react-motion` ref-forwarding APIs internally; the wrapper
 * `useMenuPopover_unstable` layers those on top.
 *
 * Also does not forward the context `safeZone` or dispatch the throttled `MENU_ENTER_EVENT`
 * on `mouseover`; both live in `useMenuPopover_unstable`, so consumers of this hook that need
 * safe-zone or nested-menu mouse-enter handling must provide their own.
 *
 * @param props - props from this instance of MenuPopover
 * @param ref - reference to root HTMLElement of MenuPopover
 */
export const useMenuPopoverBase_unstable = (props: MenuPopoverProps, ref: React.Ref<HTMLElement>): MenuPopoverState => {
  'use no memo'; // justified: compiler would optimize useMenuPopoverBase_unstable — manual opt-out to preserve runtime behavior

  const popoverRef = useMenuContext_unstable(context => context.menuPopoverRef);
  const setOpen = useMenuContext_unstable(context => context.setOpen);
  const open = useMenuContext_unstable(context => context.open);
  const openOnHover = useMenuContext_unstable(context => context.openOnHover);
  const triggerRef = useMenuContext_unstable(context => context.triggerRef);

  const isSubmenu = useIsSubmenu();
  const shouldCloseOnArrowLeft = useMenuListContext_unstable(ctx => ctx.shouldCloseOnArrowLeft ?? true);

  const { dir } = useFluent();
  const CloseArrowKey = dir === 'ltr' ? ArrowLeft : ArrowRight;

  const inline = useMenuContext_unstable(context => context.inline) ?? false;
  const mountNode = useMenuContext_unstable(context => context.mountNode);

  const rootProps = slot.always(
    {
      role: 'presentation',
      ...props,
      // FIXME:
      // `ref` is wrongly assigned to be `HTMLElement` instead of `HTMLDivElement`
      // but since it would be a breaking change to fix it, we are casting ref to it's proper type
      ref: useMergedRefs(ref, popoverRef) as React.Ref<HTMLDivElement>,
    },
    { elementType: 'div' },
  );

  const { onMouseEnter: onMouseEnterOriginal, onKeyDown: onKeyDownOriginal } = rootProps;
  rootProps.onMouseEnter = useEventCallback((event: React.MouseEvent<HTMLDivElement>) => {
    if (openOnHover || isSubmenu) {
      setOpen(event, { open: true, keyboard: false, type: 'menuPopoverMouseEnter', event });
    }
    onMouseEnterOriginal?.(event);
  });

  rootProps.onKeyDown = useEventCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    const key = event.key;
    if (key === Escape || (isSubmenu && shouldCloseOnArrowLeft && key === CloseArrowKey)) {
      if (open && popoverRef.current?.contains(event.target as HTMLElement) && !event.isDefaultPrevented()) {
        setOpen(event, { open: false, keyboard: true, type: 'menuPopoverKeyDown', event });
        // stop propagation to avoid conflicting with other elements that listen for `Escape`
        // e,g: Dialog, Popover, Menu and Tooltip
        event.preventDefault();
      }
    }
    if (key === Tab) {
      setOpen(event, { open: false, keyboard: true, type: 'menuPopoverKeyDown', event });
      if (!isSubmenu) {
        triggerRef.current?.focus();
      }
    }
    onKeyDownOriginal?.(event);
  });

  return {
    inline,
    mountNode,
    components: { root: 'div' },
    root: rootProps,
  };
};

/**
 * Create the state required to render MenuPopover.
 *
 * The returned state can be modified with hooks such as useMenuPopoverStyles_unstable,
 * before being passed to renderMenuPopover_unstable.
 *
 * Composes with `useMenuPopoverBase_unstable` and layers on Tabster focus restoration, motion ref
 * forwarding, the menu context `safeZone`, and the throttled `MENU_ENTER_EVENT` dispatched on
 * `mouseover` of the popover root (used by nested menus).
 *
 * @param props - props from this instance of MenuPopover
 * @param ref - reference to root HTMLElement of MenuPopover
 */
export const useMenuPopover_unstable = (props: MenuPopoverProps, ref: React.Ref<HTMLElement>): MenuPopoverState => {
  const restoreFocusSourceAttributes = useRestoreFocusSource();

  // Opt the menu's popover out of tabster's Escape handling. The menu closes itself on
  // Escape; without this tabster would also act on Escape (e.g. escaping a parent
  // groupper/modalizer) and move focus away from the trigger instead of restoring it.
  const ignoreEscapeKeyAttribute = useTabsterAttributes({
    focusable: { ignoreKeydown: { Escape: true } },
  });

  const tabsterAttributes = useMergedTabsterAttributes_unstable(restoreFocusSourceAttributes, ignoreEscapeKeyAttribute);

  const motionRef = useMotionForwardedRef();
  const safeZone = useMenuContext_unstable(context => context.safeZone);
  const popoverRef = useMenuContext_unstable(context => context.menuPopoverRef);

  const canDispatchCustomEventRef = React.useRef(true);
  const mouseOverListenerRef = React.useRef<{ node: HTMLElement; listener: (e: MouseEvent) => void } | null>(null);
  const [setThrottleTimeout, clearThrottleTimeout] = useTimeout();

  // use DOM listener since react events propagate up the react tree
  // no need to do `contains` logic as menus are all positioned in different portals
  const mouseOverListenerCallbackRef = React.useCallback(
    (node: HTMLElement | null) => {
      const attached = mouseOverListenerRef.current;
      if (attached?.node === node) {
        return;
      }

      attached?.node.removeEventListener('mouseover', attached.listener);
      mouseOverListenerRef.current = null;

      if (node) {
        // Dispatches the custom menu mouse enter event with throttling
        // Needs to trigger on mouseover to support keyboard + mouse together
        // i.e. keyboard opens submenus while cursor is still on the parent
        const listener = (e: MouseEvent) => {
          if (canDispatchCustomEventRef.current) {
            canDispatchCustomEventRef.current = false;
            dispatchMenuEnterEvent(popoverRef.current as HTMLElement, e);
            setThrottleTimeout(() => {
              canDispatchCustomEventRef.current = true;
            }, 250);
          }
        };
        node.addEventListener('mouseover', listener);
        mouseOverListenerRef.current = { node, listener };
      }
    },
    [popoverRef, setThrottleTimeout],
  );

  React.useEffect(() => {
    // Re-attaches when effects are restored without ref callbacks running again (e.g. React 18 StrictMode).
    // Adding the same listener twice is a no-op, so this is safe when the ref callback already attached it.
    const attached = mouseOverListenerRef.current;
    attached?.node.addEventListener('mouseover', attached.listener);

    return () => {
      clearThrottleTimeout();
      // The pending timeout that would re-enable dispatching is canceled, so re-enable it here; otherwise effects
      // restored with preserved state (StrictMode, <Activity>) would never dispatch MENU_ENTER_EVENT again.
      canDispatchCustomEventRef.current = true;
      const current = mouseOverListenerRef.current;
      current?.node.removeEventListener('mouseover', current.listener);
    };
  }, [clearThrottleTimeout]);

  const baseState = useMenuPopoverBase_unstable(props, ref);

  return {
    ...baseState,
    safeZone,
    root: {
      ...tabsterAttributes,
      ...baseState.root,
      ref: useMergedRefs(baseState.root.ref, motionRef, mouseOverListenerCallbackRef) as React.Ref<HTMLDivElement>,
    },
  };
};
