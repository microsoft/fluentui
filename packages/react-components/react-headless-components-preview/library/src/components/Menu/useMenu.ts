'use client';

import * as React from 'react';
import {
  elementContains,
  useControllableState,
  useEventCallback,
  useFirstMount,
  useId,
  useMergedRefs,
  useTimeout,
} from '@fluentui/react-utilities';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { createVirtualElementFromClick } from '@fluentui/react-positioning';
import type {
  PositioningShorthandValue,
  PositioningVirtualElement,
  SetVirtualMouseTarget,
} from '@fluentui/react-positioning';

import { useMenuContext } from './menuContext';
import { useHasParentMenuList } from './menuListPresenceContext';
import { usePositioning, resolvePositioningShorthand } from '../../positioning';
import { getActiveElement } from '../../hooks/top-layer/utils';
import { useLayerPresence } from '../../hooks/top-layer';
import type { MenuOpenChangeData, MenuOpenEvent, MenuProps, MenuState } from './Menu.types';

export const useMenu = (props: MenuProps): MenuState => {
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
  } = props;

  const triggerId = useId('menu');
  const [contextTarget, setContextTarget] = useContextTargetState();

  const triggerRef = React.useRef<HTMLElement | null>(null);
  const menuPopoverRef = React.useRef<HTMLElement | null>(null);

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

  let menuTrigger: React.ReactElement | undefined = undefined;
  let menuPopover: React.ReactElement | undefined = undefined;
  if (children.length === 2) {
    menuTrigger = children[0];
    menuPopover = children[1];
  } else if (children.length === 1) {
    menuPopover = children[0];
  }

  const [open, setOpen] = useMenuOpenState({
    hoverDelay,
    setContextTarget,
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    triggerRef: triggerRef as React.MutableRefObject<HTMLElement | null>,
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    menuPopoverRef: menuPopoverRef as React.MutableRefObject<HTMLElement | null>,
    open: props.open,
    defaultOpen: props.defaultOpen,
    onOpenChange: props.onOpenChange,
    closeOnScroll,
    openOnContext,
  });

  // Like Popover: the popover (list + items) renders only while open or animating out, so a closed Menu costs only
  // its trigger. This Menu's checked values live here, so they survive the unmount. A nested Menu inside the popover
  // unmounts with it and loses uncontrolled state (as in v9); use controlled `checkedValues` to keep it.
  const { shouldRender: shouldRenderPopover } = useLayerPresence(menuPopoverRef, { open });

  const [checkedValues, onCheckedValueChange] = useMenuSelectableState({
    checkedValues: props.checkedValues,
    defaultCheckedValues,
    onCheckedValueChange: props.onCheckedValueChange,
  });

  const resolvedPositioning = resolvePositioningShorthand(props.positioning);
  const positioningOptions = {
    position: isSubmenu ? 'after' : 'below',
    align: isSubmenu ? 'top' : 'start',
    target: openOnContext ? contextTarget : undefined,
    fallbackPositions: isSubmenu ? SUBMENU_FALLBACK_POSITIONS : undefined,
    ...resolvedPositioning,
  } as const;

  const { targetRef, containerRef } = usePositioning(positioningOptions);

  // eslint-disable-next-line @typescript-eslint/no-deprecated
  const mergedTriggerRef = useMergedRefs(triggerRef, targetRef) as React.MutableRefObject<HTMLElement | null>;
  // prettier-ignore
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  const mergedMenuPopoverRef = useMergedRefs(menuPopoverRef, containerRef) as React.MutableRefObject<HTMLElement | null>;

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
    menuPopover: shouldRenderPopover ? menuPopover : undefined,
    mountNode,
    triggerRef: mergedTriggerRef,
    menuPopoverRef: mergedMenuPopoverRef,
    openOnContext,
    open,
    setOpen,
    checkedValues,
    onCheckedValueChange,
    persistOnItemClick,
  } as MenuState;
};

const SUBMENU_FALLBACK_POSITIONS: PositioningShorthandValue[] = [
  'after',
  'after-bottom',
  'before-top',
  'before',
  'before-bottom',
  'above',
];

const useIsSubmenu = (): boolean => {
  const parentIsSubmenu = useMenuContext(ctx => ctx.isSubmenu);
  const hasParentMenuList = useHasParentMenuList();
  return parentIsSubmenu || hasParentMenuList;
};

const useContextTargetState = (): [PositioningVirtualElement | undefined, SetVirtualMouseTarget] => {
  const [virtualElement, setVirtualElement] = React.useState<PositioningVirtualElement | undefined>(undefined);
  const setContextTarget: SetVirtualMouseTarget = useEventCallback(event => {
    setVirtualElement(
      event ? createVirtualElementFromClick('nativeEvent' in event ? event.nativeEvent : event) : undefined,
    );
  });

  return [virtualElement, setContextTarget];
};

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
  state: {
    hoverDelay: number;
    setContextTarget: SetVirtualMouseTarget;
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    triggerRef: React.MutableRefObject<HTMLElement | null>;
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    menuPopoverRef: React.MutableRefObject<HTMLElement | null>;
  } & Pick<MenuProps, 'open' | 'defaultOpen' | 'onOpenChange' | 'closeOnScroll' | 'openOnContext'>,
) => {
  const { targetDocument } = useFluent();
  const parentSetOpen = useMenuContext(ctx => ctx.setOpen);

  const [open, setOpenState] = useControllableState({
    state: state.open,
    defaultState: state.defaultOpen,
    initialState: false,
  });

  const trySetOpen = useEventCallback((e: MenuOpenEvent, data: MenuOpenChangeData) => {
    state.onOpenChange?.(e, { ...data });
    if (data.open && e.type === 'contextmenu') {
      state.setContextTarget(e as React.MouseEvent);
    }

    if (!data.open) {
      state.setContextTarget(undefined);
    }

    if (data.bubble) {
      parentSetOpen(e, { ...data });
    }

    setOpenState(data.open);
  });

  const [setOpenTimeout, clearOpenTimeout] = useTimeout();
  const cancelPendingContextMenuRef = React.useRef<(() => void) | null>(null);

  const setOpen = useEventCallback((e: MenuOpenEvent, data: MenuOpenChangeData & { ignoreHoverDelay?: boolean }) => {
    clearOpenTimeout();
    cancelPendingContextMenuRef.current?.();
    cancelPendingContextMenuRef.current = null;

    if (!(e instanceof Event) && e.persist) {
      // < React 17 still uses pooled synthetic events
      e.persist();
    }

    if (data.type === 'menuTriggerContextMenu' && data.open && targetDocument) {
      // Custom triggers may pass any event, so only read the fields that are present.
      const nativeEvent: Partial<Pick<PointerEvent, 'buttons' | 'eventPhase' | 'pointerId'>> =
        'nativeEvent' in e ? e.nativeEvent : e;
      // Where `contextmenu` fires while the secondary button is still down (e.g. macOS), opening right away would let
      // the following `pointerup` light-dismiss the `popover="auto"` surface, so wait for it. Where it fires after the
      // button is released (e.g. Windows), or the event is no longer being dispatched, there is no pending `pointerup`
      // for it and the menu opens right away.
      const isRightButtonHeld =
        typeof nativeEvent.buttons === 'number' &&
        // eslint-disable-next-line no-bitwise -- `buttons` is a bitmask, 2 is the secondary button
        (nativeEvent.buttons & 2) !== 0 &&
        nativeEvent.eventPhase !== 0;

      if (isRightButtonHeld) {
        // Only the pointer that opened the context menu may complete or cancel it; -1 means no specific pointer.
        const contextPointerId =
          typeof nativeEvent.pointerId === 'number' && nativeEvent.pointerId >= 0 ? nativeEvent.pointerId : undefined;
        const isContextPointer = (pointerEvent: PointerEvent) => {
          if (contextPointerId !== undefined) {
            return pointerEvent.pointerId === contextPointerId;
          }
          // A plain `MouseEvent` has no `pointerId`, so any non-touch pointer (mouse, pen, or untyped) may complete it.
          return pointerEvent.pointerType !== 'touch';
        };

        const handlePointerUp = (pointerEvent: PointerEvent) => {
          if (isContextPointer(pointerEvent)) {
            cancelPendingPointerUp();
            trySetOpen(e, data);
          }
        };
        const handlePointerCancel = (pointerEvent: PointerEvent) => {
          if (isContextPointer(pointerEvent)) {
            cancelPendingPointerUp();
          }
        };
        const cancelPendingPointerUp = () => {
          cancelPendingContextMenuRef.current = null;
          targetDocument.removeEventListener('pointerup', handlePointerUp, { capture: true });
          targetDocument.removeEventListener('pointercancel', handlePointerCancel, { capture: true });
        };
        targetDocument.addEventListener('pointerup', handlePointerUp, { capture: true });
        targetDocument.addEventListener('pointercancel', handlePointerCancel, { capture: true });
        cancelPendingContextMenuRef.current = cancelPendingPointerUp;
        return;
      }
    }

    if (!data.ignoreHoverDelay && (e.type === 'mouseleave' || e.type === 'mouseover' || e.type === 'mousemove')) {
      setOpenTimeout(() => trySetOpen(e, data), state.hoverDelay);
    } else {
      trySetOpen(e, data);
    }
  });

  React.useEffect(() => () => cancelPendingContextMenuRef.current?.(), []);

  const closeOnScroll = open && !!state.closeOnScroll;

  // Read the refs on every event: the popover (or trigger) element can be replaced while the menu stays open.
  const getInsideElements = useEventCallback(() => [
    state.menuPopoverRef.current,
    state.openOnContext ? null : state.triggerRef.current,
  ]);

  const onScroll = useEventCallback((event: Event) => {
    const target = event.composedPath()[0] as Node | undefined;
    if (!getInsideElements().some(element => element && elementContains(element, target ?? null))) {
      setOpen(event as MenuOpenEvent, { open: false, type: 'scrollOutside', event: event as WheelEvent | TouchEvent });
    }
  });

  const scrollSubscription = React.useRef<{ roots: (Document | ShadowRoot)[]; unsubscribe: () => void } | null>(null);

  // A document listener sees only the host of a closed shadow root in `composedPath()`. Each shadow root that holds
  // the menu therefore listens too: it runs first and checks the real target, and the document skips that event.
  // Runs after every render so the shadow roots follow replaced elements; it re-subscribes only when they change.
  React.useEffect(() => {
    const roots: (Document | ShadowRoot)[] = [];
    if (closeOnScroll && targetDocument) {
      roots.push(targetDocument);
      for (const element of getInsideElements()) {
        const root = element?.getRootNode();
        if (root && 'host' in root && !roots.includes(root as ShadowRoot)) {
          roots.push(root as ShadowRoot);
        }
      }
    }

    const current = scrollSubscription.current;
    if (current && current.roots.length === roots.length && current.roots.every(root => roots.includes(root))) {
      return;
    }

    current?.unsubscribe();
    scrollSubscription.current = roots.length > 0 ? { roots, unsubscribe: subscribeToScroll(roots, onScroll) } : null;
  });

  React.useEffect(
    () => () => {
      scrollSubscription.current?.unsubscribe();
      scrollSubscription.current = null;
    },
    [],
  );

  const firstMount = useFirstMount();

  React.useEffect(() => {
    if (open || firstMount) {
      return;
    }

    const surface = state.menuPopoverRef.current;
    const activeElement = surface ? getActiveElement(surface) : targetDocument?.activeElement;

    if (targetDocument?.activeElement === targetDocument?.body || surface?.contains(activeElement ?? null)) {
      state.triggerRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, targetDocument, state.menuPopoverRef, state.triggerRef]);

  return [open, setOpen] as const;
};

/**
 * Listens for wheel and touchmove on each root, handling every event once (the innermost root sees it first).
 */
const subscribeToScroll = (roots: (Document | ShadowRoot)[], onScroll: (event: Event) => void): (() => void) => {
  const handled = new WeakSet<Event>();
  const listener = (event: Event) => {
    if (!handled.has(event)) {
      handled.add(event);
      onScroll(event);
    }
  };

  for (const root of roots) {
    root.addEventListener('wheel', listener, { passive: true });
    root.addEventListener('touchmove', listener, { passive: true });
  }

  return () => {
    for (const root of roots) {
      root.removeEventListener('wheel', listener);
      root.removeEventListener('touchmove', listener);
    }
  };
};
