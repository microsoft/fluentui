'use client';

import * as React from 'react';
import { useMenuPopoverBase_unstable } from '@fluentui/react-menu';
import type { MenuOpenChangeData, MenuPopoverProps, MenuPopoverState } from '@fluentui/react-menu';
import { elementContains, useEventCallback } from '@fluentui/react-utilities';
import { useMenuContext } from '../menuContext';
import type { MenuInternalContextValue } from '../menuContext';
import { useLayerOpenStateWith } from '../../../hooks/top-layer/useLayerOpenState';
import { useLayerFocusReturn } from '../../../hooks/top-layer/useLayerFocusReturn';
import type { TopLayerOpenChangeData } from '../../../hooks/top-layer';
import { useElementListeners } from '../../../hooks/top-layer/useElementListeners';
import { getActiveElement, getDeepActiveElement } from '../../../hooks/top-layer/utils';
import { MENU_ITEM_SELECTOR } from '../menuItemSelector';

export const useMenuPopover = (props: MenuPopoverProps, ref: React.Ref<HTMLElement>): MenuPopoverState => {
  const baseState = useMenuPopoverBase_unstable(props, ref);

  const state: MenuPopoverState = {
    ...baseState,
    root: { popover: 'auto', ...baseState.root } as MenuPopoverState['root'],
  };

  const open = useMenuContext(ctx => ctx.open);
  const setOpen = useMenuContext(ctx => ctx.setOpen);
  const triggerRef = useMenuContext(ctx => ctx.triggerRef);
  const focusFirstItemOnShowRef = useMenuContext(ctx => (ctx as MenuInternalContextValue).focusFirstItemOnShowRef);
  const menuPopoverRef = useMenuContext(ctx => ctx.menuPopoverRef) as React.RefObject<HTMLElement | null>;

  const lastDismissInputRef = useLastDismissInput(menuPopoverRef, open);

  // Returns focus to the trigger when the menu closes (or unmounts) with focus inside it, and leaves it alone when
  // focus already moved elsewhere, e.g. to an outside control the user clicked.
  const focusReturn = useLayerFocusReturn(menuPopoverRef, { target: triggerRef });

  // A popover polyfill focuses the first focusable descendant while showing, which a hover open must not do: notes
  // the focused element before the show so that `onShow` can put focus back.
  const focusBeforeShowRef = React.useRef<HTMLElement | null>(null);
  const onBeforeShow = useEventCallback((element: HTMLElement) => {
    focusBeforeShowRef.current = getDeepActiveElement(element) as HTMLElement | null;
    focusReturn.onBeforeShow(element);
  });

  // Rendered while open or closing (`useMenu`, `useLayerPresence`). Once shown, `focusgroup` is re-applied so the
  // polyfill sees the visible items, and the first enabled item takes focus unless a hover opened the menu.
  useLayerOpenStateWith(
    menuPopoverRef,
    {
      open,
      mode: 'auto',
      onShow: element => {
        const menuListEl = element.querySelector<HTMLElement>('[focusgroup]');
        menuListEl?.setAttribute('focusgroup', menuListEl.getAttribute('focusgroup') ?? '');
        const focusBeforeShow = focusBeforeShowRef.current;
        focusBeforeShowRef.current = null;
        if (focusFirstItemOnShowRef?.current !== false) {
          element.querySelector<HTMLElement>(MENU_ITEM_SELECTOR)?.focus();
        } else if (element.contains(getActiveElement(element))) {
          const doc = element.ownerDocument;
          if (focusBeforeShow?.isConnected && focusBeforeShow !== doc.body && focusBeforeShow !== doc.documentElement) {
            focusBeforeShow.focus({ preventScroll: true });
          }
          // Nothing was focused before (the body can't take focus back), or the previous element refused focus
          // Not only HTML elements take focus, e.g. `<svg tabindex="0">`
          const active = getActiveElement(element) as (Element & Partial<HTMLOrSVGElement>) | null;
          if (active && typeof active.blur === 'function' && element.contains(active)) {
            active.blur();
          }
        }
      },
      onOpenChange: (nextOpen, data) => {
        if (!nextOpen) {
          const input = lastDismissInputRef.current;
          lastDismissInputRef.current = null;
          const closeData = getCloseData(data, input);
          setOpen(closeData.event, closeData);
        }
      },
    },
    undefined,
    { ...focusReturn, onBeforeShow },
  );

  return state;
};

/**
 * Maps a browser close (light dismiss) to `MenuOpenChangeData`, using the user input that caused it when known.
 */
const getCloseData = (data: TopLayerOpenChangeData, input: Event | null): MenuOpenChangeData => {
  if (input?.type === 'keydown') {
    return { open: false, type: 'menuPopoverKeyDown', event: toReactKeyboardEvent(input as KeyboardEvent) };
  }

  // A pointer event is a real `MouseEvent`. Other closes, e.g. another popover opening or `hidePopover()`, have no
  // click to report: `clickOutside` still promises a `MouseEvent`, so they get a blank one of the toggle's type.
  return { open: false, type: 'clickOutside', event: (input as MouseEvent | null) ?? toMouseEvent(data.event) };
};

const toMouseEvent = (event: Event): MouseEvent => {
  const MouseEventConstructor = (event.target as Node | null)?.ownerDocument?.defaultView?.MouseEvent;
  return MouseEventConstructor ? new MouseEventConstructor(event.type) : (event as unknown as MouseEvent);
};

/**
 * `menuPopoverKeyDown` carries a React keyboard event, but the browser closed the menu on a native one that React
 * didn't dispatch (focus was outside the menu). Wraps it in the React synthetic event shape, so consumers can call
 * `isDefaultPrevented()`, read `nativeEvent` and the key fields as for an Escape inside the menu.
 */
const toReactKeyboardEvent = (nativeEvent: KeyboardEvent): React.KeyboardEvent<HTMLElement> => {
  let propagationStopped = false;
  return {
    nativeEvent,
    type: nativeEvent.type,
    target: nativeEvent.target,
    currentTarget: nativeEvent.currentTarget,
    bubbles: nativeEvent.bubbles,
    cancelable: nativeEvent.cancelable,
    eventPhase: nativeEvent.eventPhase,
    isTrusted: nativeEvent.isTrusted,
    timeStamp: nativeEvent.timeStamp,
    key: nativeEvent.key,
    code: nativeEvent.code,
    location: nativeEvent.location,
    repeat: nativeEvent.repeat,
    locale: '',
    altKey: nativeEvent.altKey,
    ctrlKey: nativeEvent.ctrlKey,
    metaKey: nativeEvent.metaKey,
    shiftKey: nativeEvent.shiftKey,
    // React.KeyboardEvent still declares these legacy fields.
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    charCode: nativeEvent.charCode,
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    keyCode: nativeEvent.keyCode,
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    which: nativeEvent.which,
    get defaultPrevented() {
      return nativeEvent.defaultPrevented;
    },
    getModifierState: (key: string) => nativeEvent.getModifierState(key),
    preventDefault: () => nativeEvent.preventDefault(),
    isDefaultPrevented: () => nativeEvent.defaultPrevented,
    stopPropagation: () => {
      propagationStopped = true;
      nativeEvent.stopPropagation();
    },
    isPropagationStopped: () => propagationStopped,
    persist: () => undefined,
  } as React.KeyboardEvent<HTMLElement>;
};

const BEFORETOGGLE = ['beforetoggle'];
const getBeforeToggleTypes = () => BEFORETOGGLE;

/**
 * Tracks, while the menu is open, the input that light dismissed it: a pointer press outside it until the press ends,
 * or an Escape the page left to the browser. Snapshotted when the browser starts hiding the popover (`beforetoggle`),
 * as the close is reported later on `toggle`. An Escape only counts during its own event turn and when not prevented,
 * so an Escape that something inside kept from closing the menu is never reported for a later, unrelated close.
 */
const useLastDismissInput = (menuPopoverRef: React.RefObject<HTMLElement | null>, open: boolean) => {
  const closeInputRef = React.useRef<Event | null>(null);
  const lastInputRef = React.useRef<Event | null>(null);

  // `beforetoggle` is neither bubbling nor composed, so it is listened to on the popover, which may be in a shadow root.
  const onBeforeToggle = useEventCallback((event: Event) => {
    if ((event as ToggleEvent).newState === 'closed') {
      const lastInput = lastInputRef.current;
      const isPreventedKey = lastInput?.type === 'keydown' && lastInput.defaultPrevented;
      closeInputRef.current = isPreventedKey ? null : lastInput;
      lastInputRef.current = null;
    }
  });
  useElementListeners(menuPopoverRef, onBeforeToggle, getBeforeToggleTypes);

  React.useEffect(() => {
    closeInputRef.current = null;
    lastInputRef.current = null;
    const doc = menuPopoverRef.current?.ownerDocument;
    const win = doc?.defaultView;
    if (!open || !doc || !win) {
      return;
    }

    let clearTimer: number | undefined;
    let pointerClearTimer: number | undefined;

    const onPointer = (event: Event) => {
      const popover = menuPopoverRef.current;
      const target = (event.composedPath()[0] ?? event.target) as Node | null;
      if (!popover || !elementContains(popover, target)) {
        win.clearTimeout(pointerClearTimer);
        lastInputRef.current = event;
      }
    };
    // A press only counts until it ends: a cancelled press never dismisses, and the light dismiss of a released one
    // happens during the `pointerup` task, so it is forgotten after that task and never reported for a later close.
    const onPointerEnd = (event: Event) => {
      const press = lastInputRef.current;
      if (press?.type !== 'pointerdown') {
        return;
      }
      // Only the end of the pointer that pressed ends the press
      const pressPointerId = (press as PointerEvent).pointerId;
      const endPointerId = (event as PointerEvent).pointerId;
      if (pressPointerId !== undefined && endPointerId !== undefined && pressPointerId !== endPointerId) {
        return;
      }
      win.clearTimeout(pointerClearTimer);
      if (event.type === 'pointercancel') {
        lastInputRef.current = null;
        return;
      }
      pointerClearTimer = win.setTimeout(() => {
        if (lastInputRef.current === press) {
          lastInputRef.current = null;
        }
      }, 0);
    };
    const onKeyDown = (event: Event) => {
      if ((event as KeyboardEvent).key === 'Escape') {
        lastInputRef.current = event;
        win.clearTimeout(clearTimer);
        clearTimer = win.setTimeout(() => {
          if (lastInputRef.current === event) {
            lastInputRef.current = null;
          }
        }, 0);
      }
    };

    doc.addEventListener('pointerdown', onPointer, true);
    doc.addEventListener('pointerup', onPointerEnd, true);
    doc.addEventListener('pointercancel', onPointerEnd, true);
    doc.addEventListener('keydown', onKeyDown, true);
    return () => {
      win.clearTimeout(clearTimer);
      win.clearTimeout(pointerClearTimer);
      lastInputRef.current = null;
      doc.removeEventListener('pointerdown', onPointer, true);
      doc.removeEventListener('pointerup', onPointerEnd, true);
      doc.removeEventListener('pointercancel', onPointerEnd, true);
      doc.removeEventListener('keydown', onKeyDown, true);
    };
  }, [menuPopoverRef, open]);

  return closeInputRef;
};
