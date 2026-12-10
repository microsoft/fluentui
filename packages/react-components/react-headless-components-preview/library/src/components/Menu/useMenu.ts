'use client';

import * as React from 'react';
import {
  elementContains,
  useControllableState,
  useEventCallback,
  useId,
  useIsomorphicLayoutEffect,
  useMergedRefs,
  useTimeout,
} from '@fluentui/react-utilities';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { MENU_ENTER_EVENT } from '@fluentui/react-menu';
import type {
  PositioningShorthandValue,
  PositioningVirtualElement,
  SetVirtualMouseTarget,
} from '@fluentui/react-positioning';

import { useMenuContext } from './menuContext';
import { MENU_ITEM_SELECTOR } from './menuItemSelector';
import { useHasParentMenuList } from './menuListPresenceContext';
import { usePositioning, resolvePositioningShorthand } from '../../positioning';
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

  const [open, setOpen, focusFirstItemOnShowRef] = useMenuOpenState({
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
    isSubmenu,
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
    focusFirstItemOnShowRef,
  } as MenuState;
};

const HOVER_OPEN_TYPES = new Set<MenuOpenChangeData['type']>([
  'menuTriggerMouseEnter',
  'menuTriggerMouseMove',
  'menuSafeZoneMouseEnter',
  'menuSafeZoneTimeout',
  'menuPopoverMouseEnter',
  'menuMouseEnter',
]);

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
    if (event === undefined || event === null) {
      setVirtualElement(undefined);
      return;
    }

    // Structural checks instead of `instanceof`: events from another realm (e.g. an iframe) fail `instanceof MouseEvent`.
    const mouseEvent = ('nativeEvent' in event ? event.nativeEvent : event) as MouseEvent;

    if (process.env.NODE_ENV !== 'production' && typeof mouseEvent?.clientX !== 'number') {
      // eslint-disable-next-line no-console
      console.error('Menu contextTarget should only be set from a MouseEvent');
    }

    setVirtualElement(createVirtualElementFromClick(mouseEvent));
  });

  return [virtualElement, setContextTarget];
};

const createVirtualElementFromClick = (nativeEvent: MouseEvent): PositioningVirtualElement => {
  const left = nativeEvent.clientX;
  const top = nativeEvent.clientY;
  const right = left + 1;
  const bottom = top + 1;

  return {
    getBoundingClientRect() {
      return { left, top, right, bottom, x: left, y: top, height: 1, width: 1 };
    },
  };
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
    isSubmenu: boolean;
  } & Pick<MenuProps, 'open' | 'defaultOpen' | 'onOpenChange' | 'closeOnScroll' | 'openOnContext'>,
) => {
  const { targetDocument } = useFluent();
  const parentSetOpen = useMenuContext(ctx => ctx.setOpen);
  const onOpenChange: MenuProps['onOpenChange'] = useEventCallback((e, data) => state.onOpenChange?.(e, data));

  // Whether the popover should move focus to its first item once shown: not when a hover opened it.
  const focusFirstItemOnShowRef = React.useRef(true);

  const [open, setOpenState] = useControllableState({
    state: state.open,
    defaultState: state.defaultOpen,
    initialState: false,
  });

  const trySetOpen = useEventCallback((e: MenuOpenEvent, data: MenuOpenChangeData) => {
    const event = e.type === MENU_ENTER_EVENT && 'detail' in e ? (e as unknown as CustomEvent).detail.nativeEvent : e;
    onOpenChange?.(event, { ...data });
    if (data.open) {
      focusFirstItemOnShowRef.current = !HOVER_OPEN_TYPES.has(data.type);
    }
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

  const setOpen = useEventCallback((e: MenuOpenEvent, data: MenuOpenChangeData & { ignoreHoverDelay?: boolean }) => {
    clearOpenTimeout();
    if ('persist' in e && typeof e.persist === 'function') {
      // < React 17 still uses pooled synthetic events
      e.persist();
    }

    const shouldUseDelay =
      !data.ignoreHoverDelay &&
      (e.type === 'mouseleave' || e.type === 'mouseover' || e.type === 'mousemove' || e.type === MENU_ENTER_EVENT);

    if (shouldUseDelay) {
      setOpenTimeout(() => trySetOpen(e, data), state.hoverDelay);
    } else {
      // A keyboard open of a root menu that is already open, e.g. by hover, has no show to move focus into the menu.
      const focusFirstItem = open && data.open && data.type === 'menuTriggerKeyDown' && !state.isSubmenu;
      trySetOpen(e, data);
      if (focusFirstItem) {
        state.menuPopoverRef.current?.querySelector<HTMLElement>(MENU_ITEM_SELECTOR)?.focus();
      }
    }
  });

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

  // A document listener sees only the host of a closed shadow root in `composedPath()`. Each shadow root that holds
  // the menu therefore listens too: it runs first and checks the real target, and the document skips that event.
  // The roots are resolved from the committed trigger and popover, and the listeners move only when they change, e.g.
  // when the popover is replaced inside another (closed) shadow root or document while the menu stays open.
  const [scrollRoots, setScrollRoots] = React.useState<ScrollRoot[]>(NO_SCROLL_ROOTS);
  // Runs after every render to notice replaced elements; the state only changes when the roots do.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useIsomorphicLayoutEffect(() => {
    const nextRoots = closeOnScroll ? getScrollRoots(getInsideElements(), targetDocument) : NO_SCROLL_ROOTS;
    if (nextRoots.length !== scrollRoots.length || nextRoots.some((root, index) => root !== scrollRoots[index])) {
      setScrollRoots(nextRoots);
    }
  });

  React.useEffect(() => {
    if (scrollRoots.length === 0) {
      return;
    }
    return subscribeToScroll(scrollRoots, onScroll);
  }, [scrollRoots, onScroll]);

  return [open, setOpen, focusFirstItemOnShowRef] as const;
};

type ScrollRoot = Document | ShadowRoot;

const NO_SCROLL_ROOTS: ScrollRoot[] = [];

/**
 * The documents and shadow roots of the menu elements, falling back to `targetDocument` when none is mounted.
 */
const getScrollRoots = (elements: (HTMLElement | null)[], targetDocument: Document | undefined): ScrollRoot[] => {
  const roots: ScrollRoot[] = [];
  const add = (root: ScrollRoot) => {
    if (!roots.includes(root)) {
      roots.push(root);
    }
  };
  for (const element of elements) {
    if (!element) {
      continue;
    }
    add(element.ownerDocument);
    const root = element.getRootNode();
    if ('host' in root) {
      add(root as ShadowRoot);
    }
  }
  if (roots.length === 0 && targetDocument) {
    add(targetDocument);
  }
  return roots;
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
