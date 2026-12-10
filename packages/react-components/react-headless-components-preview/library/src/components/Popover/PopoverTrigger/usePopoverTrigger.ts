'use client';

import * as React from 'react';
import {
  applyTriggerPropsToChildren,
  getTriggerChild,
  getReactElementRef,
  mergeCallbacks,
  useEventCallback,
  useTimeout,
} from '@fluentui/react-utilities';
import { useARIAButtonProps } from '@fluentui/react-aria';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { Escape } from '@fluentui/keyboard-keys';
import { usePopoverContext } from '../popoverContext';
import { toDataAttributeValue } from '../../../utils';
import type { PopoverTriggerChildProps, PopoverTriggerProps, PopoverTriggerState } from './PopoverTrigger.types';

// Grace period for the `click` that may follow a touch or pen release in a later task.
const TOUCH_CLICK_TIMEOUT = 1000;

/**
 * Whether a document-level event happened on `trigger`. The event target is retargeted to a shadow host outside the
 * trigger's shadow tree, so this checks the composed path; a closed shadow root inside the trigger hides the inner
 * nodes from it, so a closed root's host being in the path counts too.
 */
const isEventOnElement = (ev: Event, trigger: Element | null): boolean => {
  if (!trigger) {
    return false;
  }
  const path = ev.composedPath?.() ?? [];
  if (path.length === 0) {
    return trigger.contains(ev.target as Node | null);
  }
  if (path.includes(trigger)) {
    return true;
  }
  let root = trigger.getRootNode() as Node & Partial<ShadowRoot>;
  while (root.host) {
    if (root.mode === 'closed' && path.includes(root.host)) {
      return true;
    }
    root = root.host.getRootNode() as Node & Partial<ShadowRoot>;
  }
  return false;
};

/**
 * Merges refs, keeping the cleanup a callback ref returns (React 19), and calling callback refs without one with
 * `null` on detach (React 17/18). The merged ref is stable while the given refs are.
 */
const useMergedRefsWithCleanup = <T>(...refs: (React.Ref<T> | undefined)[]): React.RefCallback<T> =>
  React.useMemo(
    () => {
      let cleanups: (() => void)[] = [];

      return (node: T | null) => {
        const previousCleanups = cleanups;
        cleanups = [];
        previousCleanups.forEach(cleanup => cleanup());

        if (node === null) {
          return;
        }

        for (const ref of refs) {
          if (typeof ref === 'function') {
            const cleanup = (ref as (instance: T | null) => unknown)(node);
            cleanups.push(typeof cleanup === 'function' ? (cleanup as () => void) : () => ref(null));
          } else if (ref) {
            (ref as React.RefObject<T | null>).current = node;
            cleanups.push(() => {
              (ref as React.RefObject<T | null>).current = null;
            });
          }
        }
      };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo -- already exhaustive
    [...refs],
  );

/**
 * Returns the state for a PopoverTrigger component.
 * Applies event handlers and ARIA attributes to the child element.
 */
export const usePopoverTrigger = (props: PopoverTriggerProps): PopoverTriggerState => {
  const { children, disableButtonEnhancement = false } = props;
  const child = getTriggerChild<PopoverTriggerChildProps>(children);
  // Not every ARIA button variant declares these handlers, but any element child may receive them.
  const childPressHandlers = child?.props as
    | Pick<React.HTMLAttributes<HTMLElement>, 'onPointerDown' | 'onMouseDown'>
    | undefined;

  const open = usePopoverContext(context => context.open);
  const setOpen = usePopoverContext(context => context.setOpen);
  const triggerRef = usePopoverContext(context => context.triggerRef);
  const openOnHover = usePopoverContext(context => context.openOnHover);
  const openOnContext = usePopoverContext(context => context.openOnContext);
  const positioningCtx = usePopoverContext(context => context.positioning);
  const surfaceId = usePopoverContext(context => context.surfaceId);
  const inertTrapFocus = usePopoverContext(context => context.inertTrapFocus);

  const { targetDocument } = useFluent();

  // Cancels an `openOnContext` opening that waits for the trailing `pointerup`.
  const cancelPendingOpenRef = React.useRef<(() => void) | undefined>(undefined);
  const releaseSecondaryButtonRef = React.useRef<(() => void) | undefined>(undefined);
  // The secondary (right) button pressed on the trigger while it is still down, and the pointer that pressed it.
  const secondaryButtonDownRef = React.useRef(false);
  const secondaryPointerIdRef = React.useRef<number | undefined>(undefined);
  // `open` as it was when the current primary press started, before a light-dismiss could close the surface.
  const openOnPressRef = React.useRef<boolean | undefined>(undefined);
  const releasePressRef = React.useRef<(() => void) | undefined>(undefined);
  const [setPressTimeout, clearPressTimeout] = useTimeout();

  React.useEffect(
    () => () => {
      cancelPendingOpenRef.current?.();
      releaseSecondaryButtonRef.current?.();
      releasePressRef.current?.();
    },
    [],
  );

  const clearPress = () => {
    clearPressTimeout();
    releasePressRef.current?.();
    openOnPressRef.current = undefined;
  };

  // Forgets the press once it ends without a `click` on the trigger (released elsewhere, cancelled, window blurred),
  // so a later click without a press (e.g. `element.click()` or assistive technology) toggles from the current state.
  const trackPress = (upType: 'pointerup' | 'mouseup', cancelType?: 'pointercancel') => {
    const win = targetDocument?.defaultView;
    if (!targetDocument) {
      return;
    }

    const onUp = (ev: MouseEvent) => {
      releasePressRef.current?.();
      const pointerType = (ev as Partial<PointerEvent>).pointerType;
      if (!isEventOnElement(ev, triggerRef.current)) {
        openOnPressRef.current = undefined;
        return;
      }
      // A mouse `click` follows its `mouseup` in the same task; touch and pen may dispatch it in a later one. Either
      // way, a release that isn't followed by a `click` expires.
      setPressTimeout(
        () => {
          openOnPressRef.current = undefined;
        },
        pointerType === 'touch' || pointerType === 'pen' ? TOUCH_CLICK_TIMEOUT : 0,
      );
    };
    const onCancel = () => clearPress();

    targetDocument.addEventListener(upType, onUp, { capture: true });
    if (cancelType) {
      targetDocument.addEventListener(cancelType, onCancel, { capture: true });
    }
    win?.addEventListener('blur', onCancel);
    releasePressRef.current = () => {
      releasePressRef.current = undefined;
      targetDocument.removeEventListener(upType, onUp, { capture: true });
      if (cancelType) {
        targetDocument.removeEventListener(cancelType, onCancel, { capture: true });
      }
      win?.removeEventListener('blur', onCancel);
    };
  };

  const trackSecondaryButton = (e: React.PointerEvent<HTMLElement>) => {
    if (!openOnContext || e.button !== 2 || !targetDocument) {
      return;
    }

    releaseSecondaryButtonRef.current?.();
    secondaryButtonDownRef.current = true;
    secondaryPointerIdRef.current = e.pointerId;
    const win = targetDocument.defaultView;

    const onRelease = (ev: Event) => {
      if (ev.type === 'pointerup' && (ev as PointerEvent).button !== 2) {
        return;
      }
      secondaryButtonDownRef.current = false;
      releaseSecondaryButtonRef.current?.();
    };
    targetDocument.addEventListener('pointerup', onRelease, { capture: true });
    targetDocument.addEventListener('pointercancel', onRelease, { capture: true });
    win?.addEventListener('blur', onRelease);
    releaseSecondaryButtonRef.current = () => {
      releaseSecondaryButtonRef.current = undefined;
      targetDocument.removeEventListener('pointerup', onRelease, { capture: true });
      targetDocument.removeEventListener('pointercancel', onRelease, { capture: true });
      win?.removeEventListener('blur', onRelease);
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    clearPress();
    if (e.button === 0 || e.button === undefined) {
      openOnPressRef.current = open;
      trackPress('pointerup', 'pointercancel');
    }
    trackSecondaryButton(e);
  };

  const onMouseDown = (e: React.MouseEvent<HTMLElement>) => {
    // Fallback for environments without pointer events; a preceding `pointerdown` already captured this press.
    if (openOnPressRef.current === undefined && (e.button === 0 || e.button === undefined)) {
      clearPress();
      openOnPressRef.current = open;
      trackPress('mouseup');
    }
  };

  // Defers opening to the trailing `pointerup` of the pointer that pressed the secondary button, so popover="auto"
  // light-dismiss doesn't treat it as an outside click. Cancelled if that press is cancelled or the window blurs.
  const deferOpen = (nativeEvent: MouseEvent, doc: Document) => {
    const pointerId = secondaryPointerIdRef.current;
    const win = doc.defaultView;
    const isOriginatingPointer = (ev: PointerEvent) =>
      pointerId === undefined || ev.pointerId === undefined || ev.pointerId === pointerId;

    const onPointerUp = (ev: PointerEvent) => {
      if (!isOriginatingPointer(ev)) {
        return;
      }
      // The originating pointer's sequence ends here even if it's released with another button (e.g. a chorded
      // right+left press), so retire the listener and only open on a secondary-button release.
      cancel();
      if (ev.button === 2) {
        setOpen(nativeEvent, true);
      }
    };
    const onPointerCancel = (ev: PointerEvent) => {
      if (isOriginatingPointer(ev)) {
        cancel();
      }
    };
    const cancel = () => {
      cancelPendingOpenRef.current = undefined;
      doc.removeEventListener('pointerup', onPointerUp, { capture: true });
      doc.removeEventListener('pointercancel', onPointerCancel, { capture: true });
      win?.removeEventListener('blur', cancel);
    };

    doc.addEventListener('pointerup', onPointerUp, { capture: true });
    doc.addEventListener('pointercancel', onPointerCancel, { capture: true });
    win?.addEventListener('blur', cancel);
    cancelPendingOpenRef.current = cancel;
  };

  const onContextMenu = useEventCallback((e: React.MouseEvent<HTMLElement>) => {
    if (!openOnContext || !targetDocument) {
      return;
    }

    e.preventDefault();
    const nativeEvent = e.nativeEvent;
    cancelPendingOpenRef.current?.();

    // Keyboard context menus (Menu key, Shift+F10) have no trailing pointerup, and on Windows `contextmenu` fires
    // after the button is released, so only defer while the secondary button is still pressed.
    // eslint-disable-next-line no-bitwise
    if (e.button !== 2 || !(secondaryButtonDownRef.current || (nativeEvent.buttons & 2) !== 0)) {
      setOpen(nativeEvent, true);
      return;
    }

    deferOpen(nativeEvent, targetDocument);
  });

  const onClick = (e: React.MouseEvent<HTMLElement>) => {
    const openOnPress = openOnPressRef.current;
    clearPress();

    if (openOnContext || e.isDefaultPrevented()) {
      return;
    }

    // A light-dismiss on press may already have closed the surface; toggle from the state the press started in.
    setOpen(e, !(openOnPress ?? open));
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    clearPress();
    if (e.key === Escape && open && !e.isDefaultPrevented()) {
      setOpen(e, false);
      e.preventDefault();
    }
  };

  const onMouseEnter = (e: React.MouseEvent<HTMLElement>) => {
    if (openOnHover) {
      setOpen(e, true);
    }
  };

  const onMouseLeave = (e: React.MouseEvent<HTMLElement>) => {
    if (openOnHover) {
      setOpen(e, false);
    }
  };

  const triggerChildProps = {
    'aria-expanded': `${open}` as 'true' | 'false',
    'aria-haspopup': inertTrapFocus ? ('dialog' as const) : undefined,
    'aria-details': open ? surfaceId : undefined,
    'aria-controls': open ? surfaceId : undefined,
    'data-open': toDataAttributeValue(open),
    ...child?.props,
    onMouseEnter: useEventCallback(mergeCallbacks(child?.props.onMouseEnter, onMouseEnter)),
    onMouseLeave: useEventCallback(mergeCallbacks(child?.props.onMouseLeave, onMouseLeave)),
    // eslint-disable-next-line react-hooks/refs
    onPointerDown: useEventCallback(mergeCallbacks(childPressHandlers?.onPointerDown, onPointerDown)),
    // eslint-disable-next-line react-hooks/refs
    onMouseDown: useEventCallback(mergeCallbacks(childPressHandlers?.onMouseDown, onMouseDown)),
    onContextMenu: mergeCallbacks(child?.props.onContextMenu, onContextMenu),
    // eslint-disable-next-line react-hooks/refs
    onClick: useEventCallback(mergeCallbacks(child?.props.onClick, onClick)),
    // eslint-disable-next-line react-hooks/refs
    onKeyDown: useEventCallback(mergeCallbacks(child?.props.onKeyDown, onKeyDown)),
    ref: useMergedRefsWithCleanup(triggerRef, positioningCtx.targetRef, getReactElementRef(child)),
  };

  const ariaButtonProps = useARIAButtonProps(
    child?.type === 'button' || child?.type === 'a' ? child.type : 'div',
    triggerChildProps,
  );

  return {
    children: applyTriggerPropsToChildren(
      children,
      openOnContext ? triggerChildProps : disableButtonEnhancement ? triggerChildProps : ariaButtonProps,
    ),
  };
};
