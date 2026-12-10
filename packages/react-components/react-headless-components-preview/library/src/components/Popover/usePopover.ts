'use client';

import * as React from 'react';
import {
  useControllableState,
  useEventCallback,
  useId,
  useIsomorphicLayoutEffect,
  useTimeout,
} from '@fluentui/react-utilities';
import { usePositioning, resolvePositioningShorthand } from '../../hooks';
import type { PositioningVirtualElement } from '../../hooks';
import { useDialogLayerOpenState, useLayerPresence } from '../../hooks/top-layer';
import type { PopoverProps, PopoverState, PopoverContextValues, OpenPopoverEvents } from './Popover.types';
import { PopoverSurface } from './PopoverSurface/PopoverSurface';

// Browser closes pass their native event.
type OpenChangeEvent = OpenPopoverEvents | Event | React.SyntheticEvent;

/**
 * Returns the state for a Popover component.
 */
export const usePopover = (props: PopoverProps): PopoverState => {
  const {
    openOnHover = false,
    openOnContext = false,
    mouseLeaveDelay = 500,
    withArrow = false,
    inertTrapFocus = false,
  } = props;

  const [open, setOpenState] = useControllableState({
    state: props.open,
    defaultState: props.defaultOpen,
    initialState: false,
  });

  const [contextTarget, setContextTarget] = React.useState<{ x: number; y: number } | undefined>(undefined);

  // Latest open value: synced on commit, and updated eagerly when uncontrolled so that consecutive calls in the same
  // tick (e.g. a light-dismiss followed by a click) compare against the pending value.
  const openRef = React.useRef(open);
  useIsomorphicLayoutEffect(() => {
    openRef.current = open;
  });

  const onOpenChange = useEventCallback((e: OpenChangeEvent, shouldOpen: boolean) => {
    props.onOpenChange?.(e, { event: e, type: e.type, open: shouldOpen });
  });

  const [setOpenTimeout, clearOpenTimeout] = useTimeout();

  const commitOpen = (e: OpenChangeEvent, shouldOpen: boolean) => {
    if (shouldOpen === openRef.current) {
      return;
    }
    if (props.open === undefined) {
      openRef.current = shouldOpen;
    }
    setOpenState(shouldOpen);
    onOpenChange(e, shouldOpen);
  };

  const setOpen = useEventCallback((e: OpenChangeEvent, shouldOpen: boolean) => {
    clearOpenTimeout();

    if (isPersistableSyntheticEvent(e)) {
      // < React 17 still uses pooled synthetic events
      e.persist();
    }

    if (shouldOpen && e.type === 'contextmenu') {
      const mouseEvent = e as React.MouseEvent<HTMLElement>;
      setContextTarget({ x: mouseEvent.clientX, y: mouseEvent.clientY });
    }

    if (e.type === 'mouseleave') {
      setOpenTimeout(() => commitOpen(e, shouldOpen), mouseLeaveDelay);
    } else {
      commitOpen(e, shouldOpen);
    }
  });

  const toggleOpen = React.useCallback(
    (e: OpenPopoverEvents) => {
      setOpen(e, !open);
    },
    [setOpen, open],
  );

  const triggerRef = React.useRef<HTMLElement>(null);
  const contentRef = React.useRef<HTMLElement>(null);

  const virtualTarget = React.useMemo(
    () => (contextTarget ? createVirtualElementFromPoint(contextTarget.x, contextTarget.y) : undefined),
    [contextTarget],
  );

  const positioning = usePositioning({
    target: openOnContext ? virtualTarget : undefined,
    ...resolvePositioningShorthand(props.positioning),
  });
  const arrowRef = positioning.arrowRef as React.RefObject<HTMLDivElement | null>;

  // Turning `inertTrapFocus` off while open applies on the next open, so the surface keeps its modal semantics until then.
  const [modalWhileOpen, setModalWhileOpen] = React.useState(open && inertTrapFocus);
  if (open && inertTrapFocus && !modalWhileOpen) {
    setModalWhileOpen(true);
  } else if (!open && modalWhileOpen) {
    setModalWhileOpen(false);
  }
  const modal = inertTrapFocus || modalWhileOpen;

  const { shouldRender: shouldRenderSurface } = useLayerPresence(contentRef, { open });

  // Keep the click coordinates until the surface is gone, so a delayed or animated close doesn't reposition it.
  // Only clear them once a committed present surface goes away: an opening request still pending (e.g. a controlled
  // parent accepting it on a later render) must keep the coordinates it was made with, and a render that briefly
  // reports the surface as absent before its exit animation is tracked mustn't drop them either.
  const present = open || shouldRenderSurface;
  const wasPresentRef = React.useRef(present);
  React.useEffect(() => {
    const wasPresent = wasPresentRef.current;
    wasPresentRef.current = present;
    if (wasPresent && !present && !open) {
      setContextTarget(undefined);
    }
  }, [present, open]);

  useDialogLayerOpenState(contentRef, {
    open,
    mode: modal ? 'modal' : 'auto',
    onOpenChange: (nextOpen, { event }) => setOpen(event, nextOpen),
    // Back to the trigger when focus was inside as the surface started closing.
    returnFocus: { target: triggerRef },
  });

  const children = React.Children.toArray(props.children) as React.ReactElement[];

  if (process.env.NODE_ENV !== 'production') {
    if (children.length === 0) {
      // eslint-disable-next-line no-console
      console.warn('Popover must contain at least one child');
    }

    if (children.length > 2) {
      // eslint-disable-next-line no-console
      console.warn('Popover must contain at most two children');
    }
  }

  let popoverTrigger: React.ReactElement | undefined;
  let popoverSurface: React.ReactElement | undefined;

  if (children.length === 2) {
    popoverTrigger = children[0];
    popoverSurface = children[1];
  } else if (children.length === 1) {
    popoverSurface = children[0];
  }

  // `PopoverSurface` registers its own `id` so the trigger's ARIA references follow it. The `id` of a direct surface
  // child is read during render too, so server-rendered markup references it before any effect runs.
  const [registeredSurfaceId, registerSurfaceId] = React.useState<string | undefined>(undefined);
  const generatedSurfaceId = useId('fui-popover-surface-');
  // Only a direct `PopoverSurface` (also exported as `TeachingPopoverSurface`) renders its `id`: a wrapper's `id`
  // belongs to the wrapper, not to the surface.
  const childSurfaceId =
    React.isValidElement<{ id?: string }>(popoverSurface) && popoverSurface.type === PopoverSurface
      ? popoverSurface.props.id
      : undefined;
  const surfaceId = registeredSurfaceId ?? childSurfaceId ?? props.id ?? generatedSurfaceId;

  return {
    open,
    setOpen,
    toggleOpen,
    triggerRef,
    contentRef,
    arrowRef,
    popoverTrigger,
    popoverSurface,
    openOnHover,
    openOnContext,
    withArrow,
    // The effective value: stays true while a modal opening lasts.
    inertTrapFocus: modal,
    onOpenChange: props.onOpenChange,
    contextTarget,
    setContextTarget,
    positioning,
    surfaceId,
    registerSurfaceId,
    shouldRenderSurface,
  };
};

export const usePopoverContextValues = (state: PopoverState): PopoverContextValues => {
  const {
    open,
    setOpen,
    toggleOpen,
    triggerRef,
    contentRef,
    arrowRef,
    openOnHover,
    openOnContext,
    withArrow,
    inertTrapFocus,
    positioning,
    surfaceId,
    registerSurfaceId,
  } = state;

  // Stable, so the trigger and surface selecting `context.positioning` don't re-render on every Popover render.
  const positioningContext = React.useMemo(
    () => ({ targetRef: positioning.targetRef, containerRef: positioning.containerRef }),
    [positioning.targetRef, positioning.containerRef],
  );

  return {
    popover: {
      open,
      setOpen,
      toggleOpen,
      triggerRef,
      contentRef,
      arrowRef,
      openOnHover,
      openOnContext,
      withArrow,
      inertTrapFocus,
      positioning: positioningContext,
      surfaceId,
      registerSurfaceId,
    },
  };
};

// Cross-realm safe: `instanceof Event` fails for native events from other windows (e.g. iframes).
const isPersistableSyntheticEvent = (e: OpenChangeEvent): e is React.SyntheticEvent =>
  'nativeEvent' in e && 'persist' in e && typeof e.persist === 'function';

const createVirtualElementFromPoint = (left: number, top: number): PositioningVirtualElement => ({
  getBoundingClientRect() {
    return { left, top, right: left + 1, bottom: top + 1, x: left, y: top, width: 1, height: 1 };
  },
});
