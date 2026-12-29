'use client';

import * as React from 'react';
import {
  resolvePositioningShorthand,
  createVirtualElementFromClick,
  usePositioning,
  useSafeZoneArea,
  usePositioningSlideDirection,
  type PositioningShorthandValue,
  type PositioningImperativeRef,
} from '@fluentui/react-positioning';
import { presenceMotionSlot } from '@fluentui/react-motion';
import {
  useControllableState,
  useId,
  useOnClickOutside,
  useEventCallback,
  useOnScrollOutside,
  elementContains,
  useTimeout,
  useFirstMount,
  useMergedRefs,
  useIsomorphicLayoutEffect,
  getTriggerChild,
} from '@fluentui/react-utilities';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { useFocusFinders } from '@fluentui/react-tabster';

import { useMenuContext_unstable } from '../../contexts/menuContext';
import { MENU_SAFEZONE_TIMEOUT_EVENT, MENU_ENTER_EVENT, useOnMenuMouseEnter, useIsSubmenu } from '../../utils';
import { menuItemClassNames } from '../MenuItem/useMenuItemStyles.styles';
import type {
  MenuBaseProps,
  MenuBaseState,
  MenuOpenChangeData,
  MenuOpenEvent,
  MenuProps,
  MenuState,
} from './Menu.types';
import { MenuSurfaceMotion } from './MenuSurfaceMotion';

// If it's not possible to position the submenu in smaller viewports, try
// and fallback to this order of positions
const submenuFallbackPositions: PositioningShorthandValue[] = [
  'after',
  'after-bottom',
  'before-top',
  'before',
  'before-bottom',
  'above',
];

/**
 * Create the state required to render Menu.
 *
 * The returned state can be modified with hooks such as useMenuStyles,
 * before being passed to renderMenu_unstable.
 *
 * @param props - props from this instance of Menu
 */
export const useMenu_unstable = (props: MenuProps & { safeZone?: boolean | { timeout?: number } }): MenuState => {
  const { surfaceMotion, ...baseProps } = props;
  const baseState = useMenuBase_unstable(baseProps);

  return {
    ...baseState,
    components: {
      surfaceMotion: MenuSurfaceMotion,
    },
    surfaceMotion: presenceMotionSlot(surfaceMotion, {
      elementType: MenuSurfaceMotion,
      defaultProps: {
        visible: baseState.open,
        appear: true,
        unmountOnExit: true,
      },
    }),
  };
};

/**
 * Base hook for Menu component, produces state required to render the component.
 * It doesn't set any design-related slots specific to Menu such as `surfaceMotion`.
 *
 * @param props - props from this instance of Menu
 */
export const useMenuBase_unstable = (
  props: MenuBaseProps & { safeZone?: boolean | { timeout?: number } },
): MenuBaseState => {
  const isSubmenu = useIsSubmenu();
  const {
    hoverDelay = 500,
    inline = false,
    hasCheckmarks = false,
    hasIcons = false,
    closeOnScroll = false,
    openOnContext = false,
    persistOnItemClick = false,
    openOnHover = isSubmenu,
    defaultCheckedValues,
    mountNode = null,
    safeZone,
  } = props;

  const { targetDocument } = useFluent();
  const [contextTarget, setContextTargetState] = React.useState<MenuState['contextTarget']>();
  const positioningRef = React.useRef<PositioningImperativeRef>(null);

  const resolvedPositioning = resolvePositioningShorthand(props.positioning);
  // Match spread precedence, including an explicitly undefined or null target.
  const shouldUseContextTarget =
    openOnContext && !Object.prototype.propertyIsEnumerable.call(resolvedPositioning, 'target');
  const previousShouldUseContextTarget = React.useRef(shouldUseContextTarget);
  const mergedPositioningRef = useMergedRefs(positioningRef, resolvedPositioning.positioningRef);
  const setContextTarget: MenuState['setContextTarget'] = useEventCallback(event => {
    const target = event
      ? createVirtualElementFromClick('nativeEvent' in event ? event.nativeEvent : event)
      : undefined;
    setContextTargetState(target);
    if (shouldUseContextTarget) {
      positioningRef.current?.setTarget(target ?? null);
    }
  });
  const handlePositionEnd = usePositioningSlideDirection({
    targetDocument,
    onPositioningEnd: resolvedPositioning.onPositioningEnd,
  });

  const positioningOptions = {
    position: isSubmenu ? 'after' : 'below',
    align: isSubmenu ? 'top' : 'start',
    fallbackPositions: isSubmenu ? submenuFallbackPositions : undefined,
    ...resolvedPositioning,
    positioningRef: mergedPositioningRef,
    onPositioningEnd: handlePositionEnd,
  } as const;

  const children = React.Children.toArray(props.children) as React.ReactElement[];

  if (process.env.NODE_ENV !== 'production') {
    if (children.length === 0) {
      // eslint-disable-next-line no-console
      console.warn('Menu must contain at least one child');
    }

    if (children.length > 2) {
      // eslint-disable-next-line no-console
      console.warn('Menu must contain at most two children');
    }
  }

  let menuTrigger: React.ReactElement<{ children?: React.ReactElement }> | undefined = undefined;
  let menuPopover: React.ReactElement | undefined = undefined;
  if (children.length === 2) {
    menuTrigger = children[0] as React.ReactElement<{ children?: React.ReactElement }>;
    menuPopover = children[1];
  } else if (children.length === 1) {
    menuPopover = children[0];
  }

  const triggerChild = getTriggerChild<{ id?: string }>(menuTrigger?.props.children);
  const triggerId = useId('menu', triggerChild?.props.id);

  const { targetRef, containerRef } = usePositioning(positioningOptions);

  const syncContextTarget = useEventCallback(() => {
    const wasUsingContextTarget = previousShouldUseContextTarget.current;
    previousShouldUseContextTarget.current = shouldUseContextTarget;
    if (!positioningOptions.target) {
      if (wasUsingContextTarget && !shouldUseContextTarget) {
        positioningRef.current?.setTarget(null);
      } else if (shouldUseContextTarget && contextTarget) {
        positioningRef.current?.setTarget(contextTarget);
      }
    }
  });
  // Only reconcile prop changes; a new context target must not overwrite the consumer's event-time override.
  useIsomorphicLayoutEffect(syncContextTarget, [shouldUseContextTarget, positioningOptions.target, syncContextTarget]);

  const enableSafeZone = safeZone && openOnHover;
  const safeZoneDescriptorRef = React.useRef({
    isInside: false,
    mouseCoordinates: { x: 0, y: 0 },
  });

  const safeZoneHandle = useSafeZoneArea({
    disabled: !enableSafeZone,
    timeout: typeof safeZone === 'object' ? safeZone.timeout : 300,

    onSafeZoneEnter: e => {
      setOpen(e, { open: true, keyboard: false, type: 'menuSafeZoneMouseEnter', event: e });
      safeZoneDescriptorRef.current.isInside = true;
    },
    onSafeZoneLeave: () => {
      safeZoneDescriptorRef.current.isInside = false;
    },
    onSafeZoneMove: e => {
      safeZoneDescriptorRef.current.mouseCoordinates = {
        x: e.clientX,
        y: e.clientY,
      };
    },
    onSafeZoneTimeout: () => {
      const event = new CustomEvent(MENU_SAFEZONE_TIMEOUT_EVENT);

      setOpen(event, { open: false, keyboard: false, type: 'menuSafeZoneTimeout', event });

      if (safeZoneDescriptorRef.current.isInside && targetDocument) {
        const elementsInPoint = targetDocument.elementsFromPoint(
          safeZoneDescriptorRef.current.mouseCoordinates.x,
          safeZoneDescriptorRef.current.mouseCoordinates.y,
        );
        const menuItemEl = elementsInPoint.find(el => {
          return el.classList.contains(menuItemClassNames.root);
        }) as HTMLElement | null;

        menuItemEl?.dispatchEvent(event);
      }
    },
  });

  const triggerRef = useMergedRefs(targetRef, safeZoneHandle.targetRef);
  const menuPopoverRef = useMergedRefs(containerRef, safeZoneHandle.containerRef);

  // TODO Better way to narrow types ?
  const [open, setOpen] = useMenuOpenState({
    hoverDelay,
    isSubmenu,
    setContextTarget,
    closeOnScroll,
    menuPopoverRef,
    triggerRef,
    open: props.open,
    defaultOpen: props.defaultOpen,
    onOpenChange: props.onOpenChange,
    openOnContext,
  });

  const [checkedValues, onCheckedValueChange] = useMenuSelectableState({
    checkedValues: props.checkedValues,
    defaultCheckedValues,
    onCheckedValueChange: props.onCheckedValueChange,
  });

  return {
    inline,
    hoverDelay,
    triggerId,
    isSubmenu,
    openOnHover,
    contextTarget,
    setContextTarget,
    hasCheckmarks,
    hasIcons,
    closeOnScroll,
    menuTrigger,
    menuPopover,
    mountNode,
    triggerRef,
    menuPopoverRef,
    openOnContext,
    open,
    setOpen,
    checkedValues,
    onCheckedValueChange,
    persistOnItemClick,
    safeZone: safeZoneHandle.elementToRender,
  };
};

/**
 * Adds appropriate state values and handlers for selectable items
 * i.e checkboxes and radios
 */
const useMenuSelectableState = (
  props: Pick<MenuProps, 'checkedValues' | 'defaultCheckedValues' | 'onCheckedValueChange'>,
) => {
  const [checkedValues, setCheckedValues] = useControllableState({
    state: props.checkedValues,
    defaultState: props.defaultCheckedValues,
    initialState: {},
  });
  const onCheckedValueChange: MenuState['onCheckedValueChange'] = useEventCallback((e, { name, checkedItems }) => {
    props.onCheckedValueChange?.(e, { name, checkedItems });

    setCheckedValues(currentValue => ({
      ...currentValue,
      [name]: checkedItems,
    }));
  });

  return [checkedValues, onCheckedValueChange] as const;
};

const useMenuOpenState = (
  state: Pick<
    MenuState,
    | 'isSubmenu'
    | 'menuPopoverRef'
    | 'setContextTarget'
    | 'triggerRef'
    | 'openOnContext'
    | 'closeOnScroll'
    | 'hoverDelay'
  > &
    Pick<MenuProps, 'open' | 'defaultOpen' | 'onOpenChange'>,
) => {
  const { targetDocument } = useFluent();
  const parentSetOpen = useMenuContext_unstable(context => context.setOpen);
  const parentPopoverRef = useMenuContext_unstable(context => context.menuPopoverRef);
  const onOpenChange: MenuProps['onOpenChange'] = useEventCallback((e, data) => state.onOpenChange?.(e, data));

  const enteringTriggerRef = React.useRef(false);
  const openEventRef = React.useRef<MenuOpenEvent | undefined>(undefined);

  const [open, setOpenState] = useControllableState({
    state: state.open,
    defaultState: state.defaultOpen,
    initialState: false,
  });

  const trySetOpen = useEventCallback((e: MenuOpenEvent, data: MenuOpenChangeData) => {
    const event = e instanceof CustomEvent && e.type === MENU_ENTER_EVENT ? e.detail.nativeEvent : e;
    if (data.open && e.type === 'contextmenu') {
      state.setContextTarget(e as React.MouseEvent);
    }

    if (!data.open) {
      state.setContextTarget(undefined);
    }

    openEventRef.current = data.open ? event : undefined;

    onOpenChange?.(event, { ...data });

    if (data.bubble) {
      parentSetOpen(e, { ...data });
    }

    setOpenState(data.open);
  });

  const [setOpenTimeout, clearOpenTimeout] = useTimeout();

  const setOpen = useEventCallback((e: MenuOpenEvent, data: MenuOpenChangeData & { ignoreHoverDelay?: boolean }) => {
    clearOpenTimeout();
    if (!(e instanceof Event) && e.persist) {
      // < React 17 still uses pooled synthetic events
      e.persist();
    }

    const shouldUseDelay =
      !data.ignoreHoverDelay &&
      (e.type === 'mouseleave' || e.type === 'mouseover' || e.type === 'mousemove' || e.type === MENU_ENTER_EVENT);

    if (shouldUseDelay) {
      if (state.triggerRef.current?.contains(e.target as HTMLElement)) {
        enteringTriggerRef.current = e.type === 'mouseover' || e.type === 'mousemove';
      }

      setOpenTimeout(() => trySetOpen(e, data), state.hoverDelay);
    } else {
      trySetOpen(e, data);
    }
  });

  useOnClickOutside({
    contains: elementContains,
    disabled: !open,
    element: targetDocument,
    refs: [state.menuPopoverRef, !state.openOnContext && state.triggerRef].filter(
      Boolean,
      // eslint-disable-next-line @typescript-eslint/no-deprecated
    ) as React.MutableRefObject<HTMLElement | null>[],
    callback: event => setOpen(event, { open: false, type: 'clickOutside', event }),
  });

  // only close on scroll for context, or when closeOnScroll is specified
  const closeOnScroll = state.openOnContext || state.closeOnScroll;
  useOnScrollOutside({
    contains: elementContains,
    element: targetDocument,
    callback: event => setOpen(event, { open: false, type: 'scrollOutside', event }),
    refs: [state.menuPopoverRef, !state.openOnContext && state.triggerRef].filter(
      Boolean,
      // eslint-disable-next-line @typescript-eslint/no-deprecated
    ) as React.MutableRefObject<HTMLElement | null>[],
    disabled: !open || !closeOnScroll,
  });

  useOnMenuMouseEnter({
    element: targetDocument,
    callback: event => {
      const { ignoreHoverDelay } = (event as unknown as CustomEvent<{ ignoreHoverDelay?: true }>).detail;
      const shouldClose = ignoreHoverDelay
        ? // Another submenu opened, see the effect below. A menu inside of that one stays open.
          state.isSubmenu && !elementContains(event.target as HTMLElement, state.triggerRef.current)
        : // When moving from a menu directly back to its trigger, this handler can close the menu
          // Explicitly check a flag to see if this situation happens
          !enteringTriggerRef.current;

      if (shouldClose) {
        setOpen(event, { open: false, type: 'menuMouseEnter', event, ignoreHoverDelay });
        // Leaving a parent menu again cancels the close. It can be several levels up.
        const enteredMenu = event.target as HTMLElement;
        if (elementContains(enteredMenu, state.triggerRef.current)) {
          enteredMenu.addEventListener('mouseleave', clearOpenTimeout, { once: true });
        }
      }
    },
    disabled: !open,
    refs: [state.menuPopoverRef],
  });

  // Same as system menus: an open submenu stays open when the mouse leaves its parent menu.
  // Not in a shadow root, where the menu enter event that closes the submenu later does not reach the document.
  React.useEffect(() => {
    const parentPopover = parentPopoverRef.current;
    if (!open || !parentPopover || parentPopover.getRootNode() !== targetDocument) {
      return;
    }

    parentPopover.addEventListener('mouseleave', clearOpenTimeout);
    return () => parentPopover.removeEventListener('mouseleave', clearOpenTimeout);
  }, [open, parentPopoverRef, clearOpenTimeout, targetDocument]);

  // A submenu that opens closes the other open submenus. Without the hover delay, because leaving the parent menu cancels it.
  React.useEffect(() => {
    const openEvent = openEventRef.current;
    openEventRef.current = undefined;
    if (open && openEvent && state.isSubmenu) {
      const nativeEvent = 'nativeEvent' in openEvent ? openEvent.nativeEvent : openEvent;
      state.menuPopoverRef.current?.dispatchEvent(
        new CustomEvent(MENU_ENTER_EVENT, { bubbles: true, detail: { nativeEvent, ignoreHoverDelay: true } }),
      );
    }
  }, [open, state.isSubmenu, state.menuPopoverRef]);

  // Manage focus for open state
  const { findFirstFocusable } = useFocusFinders();
  const focusFirst = React.useCallback(() => {
    const firstFocusable = findFirstFocusable(state.menuPopoverRef.current);
    firstFocusable?.focus();
  }, [findFirstFocusable, state.menuPopoverRef]);

  const firstMount = useFirstMount();
  React.useEffect(() => {
    if (open) {
      focusFirst();
    } else {
      // Skip the initial render — focus should only be restored when the menu
      // transitions from open → closed, not on mount.
      if (!firstMount) {
        if (
          // Focus landed on <body> after the popover was removed from the DOM,
          // meaning the user's focus has nowhere meaningful to go.
          targetDocument?.activeElement === targetDocument?.body ||
          // The surfaceMotion presence component delays unmounting the popover
          // (e.g. during an exit animation), so focus may still be inside the
          // popover even though `open` is already false. Proactively move it
          // to the trigger before the DOM element is eventually removed.
          state.menuPopoverRef.current?.contains(targetDocument?.activeElement ?? null)
        ) {
          // We know that React effects are sync so we focus the trigger here
          // after any event handler (event handlers will update state and re-render).
          // Since the browser only performs the default behaviour for the Tab key once
          // keyboard events have fully bubbled up the window, the browser will move
          // focus to the next tabbable element before/after the trigger if needed.
          // If the Tab key was not pressed, focus will remain on the trigger as expected.
          state.triggerRef.current?.focus();
        }
      }
    }
    // firstMount change should not re-run this effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.triggerRef, state.isSubmenu, open, focusFirst, targetDocument, state.menuPopoverRef]);

  return [open, setOpen] as const;
};
