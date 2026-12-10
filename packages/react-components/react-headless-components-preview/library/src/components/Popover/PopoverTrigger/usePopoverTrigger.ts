'use client';

import * as React from 'react';
import {
  applyTriggerPropsToChildren,
  getTriggerChild,
  getReactElementRef,
  mergeCallbacks,
  useMergedRefs,
  useEventCallback,
  useTimeout,
} from '@fluentui/react-utilities';
import { useARIAButtonProps } from '@fluentui/react-aria';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { Escape } from '@fluentui/keyboard-keys';
import { usePopoverContext } from '../popoverContext';
import { toDataAttributeValue } from '../../../utils';
import type { PopoverTriggerChildProps, PopoverTriggerProps, PopoverTriggerState } from './PopoverTrigger.types';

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

  // Document listeners that track a press until it ends; `secondaryButton` is present while that button is down.
  const listenersRef = React.useRef<Partial<Record<'contextOpen' | 'secondaryButton' | 'press', () => void>>>({});
  // `open` as it was when the current primary press started, before a light-dismiss could close the surface.
  const openOnPressRef = React.useRef<boolean | undefined>(undefined);
  // The pointer holding the secondary button; releases of other pointers don't end that press.
  const secondaryPointerIdRef = React.useRef<number | undefined>(undefined);
  React.useEffect(
    () => () => {
      Object.values(listenersRef.current).forEach(remove => remove?.());
      listenersRef.current = {};
      secondaryPointerIdRef.current = undefined;
      openOnPressRef.current = undefined;
    },
    [],
  );

  const unlisten = (key: keyof typeof listenersRef.current) => {
    listenersRef.current[key]?.();
    delete listenersRef.current[key];
  };
  // `onBlur` runs when the window loses focus, since a press released outside it never reaches the document.
  const listen = (
    key: keyof typeof listenersRef.current,
    listeners: Record<string, (ev: Event) => void>,
    onBlur?: () => void,
  ) => {
    unlisten(key);
    if (!targetDocument) {
      return;
    }
    const win = targetDocument.defaultView;
    const entries = Object.entries(listeners);
    entries.forEach(([type, listener]) => targetDocument.addEventListener(type, listener, { capture: true }));
    if (onBlur) {
      win?.addEventListener('blur', onBlur);
    }
    listenersRef.current[key] = () => {
      entries.forEach(([type, listener]) => targetDocument.removeEventListener(type, listener, { capture: true }));
      if (onBlur) {
        win?.removeEventListener('blur', onBlur);
      }
    };
  };

  const [setPressTimeout, clearPressTimeout] = useTimeout();

  const clearPress = () => {
    clearPressTimeout();
    unlisten('press');
    openOnPressRef.current = undefined;
  };

  // The trigger's `click` follows its release in the same task; a press released elsewhere or cancelled is forgotten,
  // so a later click without a press (e.g. `element.click()`) toggles from the current state.
  const startPress = (upType: 'pointerup' | 'mouseup') => {
    clearPress();
    openOnPressRef.current = open;
    listen(
      'press',
      {
        [upType]: (ev: Event) => {
          const trigger = triggerRef.current;
          if (trigger && (ev.composedPath?.().includes(trigger) ?? trigger.contains(ev.target as Node | null))) {
            unlisten('press');
            setPressTimeout(() => {
              openOnPressRef.current = undefined;
            }, 0);
          } else {
            clearPress();
          }
        },
        pointercancel: clearPress,
      },
      clearPress,
    );
  };

  const matchesPointer = (ev: Event, expectedId: number | undefined) => {
    const { pointerId } = ev as PointerEvent;
    return pointerId === undefined || expectedId === undefined || pointerId === expectedId;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button === 0 || e.button === undefined) {
      startPress('pointerup');
    } else if (openOnContext && e.button === 2) {
      const pointerId = e.pointerId;
      secondaryPointerIdRef.current = pointerId;
      const clearSecondaryButton = () => {
        secondaryPointerIdRef.current = undefined;
        unlisten('secondaryButton');
      };
      const release = (ev: Event) => {
        if (matchesPointer(ev, pointerId)) {
          clearSecondaryButton();
        }
      };
      listen('secondaryButton', { pointerup: release, pointercancel: release }, clearSecondaryButton);
    }
  };

  const onMouseDown = (e: React.MouseEvent<HTMLElement>) => {
    // Fallback for environments without pointer events; a preceding `pointerdown` already captured this press.
    if (openOnPressRef.current === undefined && (e.button === 0 || e.button === undefined)) {
      startPress('mouseup');
    }
  };

  const onContextMenu = useEventCallback((e: React.MouseEvent<HTMLElement>) => {
    if (!openOnContext || !targetDocument) {
      return;
    }

    e.preventDefault();
    const nativeEvent = e.nativeEvent;
    unlisten('contextOpen');

    // Keyboard context menus (Menu key, Shift+F10) have no trailing pointerup, and on Windows `contextmenu` fires
    // after the button is released, so only defer while the secondary button is still pressed.
    // eslint-disable-next-line no-bitwise
    if (e.button !== 2 || !(listenersRef.current.secondaryButton || (nativeEvent.buttons & 2) !== 0)) {
      setOpen(nativeEvent, true);
      return;
    }

    // Defer to the trailing `pointerup` so popover="auto" light-dismiss doesn't treat it as an outside click.
    // A chorded press ends with a release of another button; that retires the pending opening without opening.
    const pointerId = secondaryPointerIdRef.current ?? (nativeEvent as Partial<PointerEvent>).pointerId;
    listen(
      'contextOpen',
      {
        pointerup: ev => {
          if (!matchesPointer(ev, pointerId)) {
            return;
          }
          unlisten('contextOpen');
          if ((ev as PointerEvent).button === 2) {
            setOpen(nativeEvent, true);
          }
        },
        pointercancel: ev => {
          if (matchesPointer(ev, pointerId)) {
            unlisten('contextOpen');
          }
        },
      },
      () => unlisten('contextOpen'),
    );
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
    ref: useMergedRefs(triggerRef, positioningCtx.targetRef, getReactElementRef(child)),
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
