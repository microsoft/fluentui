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

  const isControlled = props.open !== undefined;

  // Latest open value: synced on commit, and updated eagerly when uncontrolled so that consecutive calls in the same
  // tick (e.g. a light-dismiss followed by a click) compare against the pending value.
  const openRef = React.useRef(open);
  // The latest controlled change requested from the parent, so a request reversing it (e.g. leaving before a delayed
  // hover-open is accepted) still notifies the parent. Kept across commits of older requests the parent accepts later,
  // and cleared once `open` has flipped for every requested change, so an older matching commit doesn't clear it.
  const pendingOpenRef = React.useRef<boolean | undefined>(undefined);
  // The number of requested controlled changes that `open` hasn't flipped for yet.
  const pendingFlipsRef = React.useRef(0);
  useIsomorphicLayoutEffect(() => {
    const openChanged = open !== openRef.current;
    openRef.current = open;
    if (!isControlled) {
      pendingFlipsRef.current = 0;
      pendingOpenRef.current = undefined;
    } else if (openChanged && pendingFlipsRef.current > 0) {
      pendingFlipsRef.current -= 1;
      if (pendingFlipsRef.current === 0) {
        pendingOpenRef.current = undefined;
      }
    }
  }, [open, isControlled]);

  const triggerRef = React.useRef<HTMLElement>(null);
  const contentRef = React.useRef<HTMLElement>(null);

  const { shouldRender: shouldRenderSurface } = useLayerPresence(contentRef, { open });

  const present = open || shouldRenderSurface;
  const presentRef = React.useRef(present);
  useIsomorphicLayoutEffect(() => {
    presentRef.current = present;
  }, [present]);

  const onOpenChange = useEventCallback((e: OpenChangeEvent, shouldOpen: boolean) => {
    props.onOpenChange?.(e, { event: e, type: e.type, open: shouldOpen });
  });

  const [setOpenTimeout, clearOpenTimeout] = useTimeout();

  const commitOpen = (e: OpenChangeEvent, shouldOpen: boolean) => {
    if (shouldOpen === openRef.current && pendingOpenRef.current !== !shouldOpen) {
      return;
    }
    if (!isControlled) {
      openRef.current = shouldOpen;
    } else {
      // Only a reversal adds a flip: repeating a request (e.g. while the parent rejects it) flips `open` once at most.
      if (pendingOpenRef.current !== shouldOpen) {
        pendingFlipsRef.current += 1;
      }
      pendingOpenRef.current = shouldOpen;
    }
    if (!shouldOpen && !presentRef.current) {
      // A close reversing an opening that never presented the surface (e.g. one a controlled parent cancels) discards
      // its pending coordinates; the presence cleanup below only runs for a surface that was present.
      setContextTarget(undefined);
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
    } else if (shouldOpen && !openRef.current) {
      // A new non-context opening (e.g. hover while the surface is exiting) anchors to the trigger again.
      setContextTarget(undefined);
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

  // Keep the click coordinates until a present surface is gone, so a delayed or animated close doesn't reposition it,
  // and an opening a controlled parent accepts on a later render still uses them. Cleared during render, so the render
  // that drops the surface drops them too, rather than in a passive effect that React 17 can flush later.
  const [wasPresent, setWasPresent] = React.useState(present);
  if (wasPresent !== present) {
    setWasPresent(present);
    if (!present) {
      setContextTarget(undefined);
    }
  }

  const virtualTarget = React.useMemo(() => {
    if (!contextTarget) {
      return undefined;
    }
    // The trigger is mounted once right-clicked; boundaries clip the point against its ancestors.
    // eslint-disable-next-line react-hooks/refs
    return createVirtualElementFromPoint(contextTarget.x, contextTarget.y, triggerRef.current ?? undefined);
  }, [contextTarget]);

  const positioning = usePositioning({
    target: openOnContext ? virtualTarget : undefined,
    ...resolvePositioningShorthand(props.positioning),
    // Only while the surface is present: the commit that drops it may also change the target, and must not position
    // (or configure) the surface element it just detached.
    enabled: present,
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

  // `PopoverSurface` registers its own `id` so the trigger's ARIA references follow it. A direct `PopoverSurface` child's
  // `id` is also read during render so server-rendered markup references it; a wrapper's `id` isn't the surface's.
  const [registeredSurfaceId, registerSurfaceId] = React.useState<string | undefined>(undefined);
  const generatedSurfaceId = useId('fui-popover-surface-');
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

const createVirtualElementFromPoint = (
  left: number,
  top: number,
  contextElement: Element | undefined,
): PositioningVirtualElement => ({
  getBoundingClientRect() {
    return { left, top, right: left + 1, bottom: top + 1, x: left, y: top, width: 1, height: 1 };
  },
  contextElement,
});
