'use client';

import * as React from 'react';
import { useMenuTriggerBase_unstable } from '@fluentui/react-menu';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import {
  applyTriggerPropsToChildren,
  getTriggerChild,
  isHTMLElement,
  useEventCallback,
} from '@fluentui/react-utilities';
import { useMenuContext } from '../menuContext';
import { MENU_ITEM_SELECTOR } from '../menuItemSelector';
import { toDataAttributeValue } from '../../../utils';
import type { MenuTriggerChildProps, MenuTriggerProps, MenuTriggerState } from '@fluentui/react-menu';

type TriggerChildProps = {
  'data-open'?: string;
  // eslint-disable-next-line @nx/workspace-consistent-callback-type -- can't change type of existing callback
  onContextMenu?: React.MouseEventHandler<HTMLElement>;
};

/**
 * Mirrors the `isTargetDisabled` check used inside `@fluentui/react-menu`'s
 * `useMenuTriggerBase_unstable` onContextMenu handler. Kept local because the
 * helper is not exported by `@fluentui/react-menu`.
 */
const isTargetDisabled = (event: React.SyntheticEvent): boolean => {
  const isDisabled = (element: EventTarget | null) =>
    isHTMLElement(element) && (element.hasAttribute('disabled') || element.getAttribute('aria-disabled') === 'true');
  return isDisabled(event.target) || isDisabled(event.currentTarget);
};

const SECONDARY_BUTTON = 2;
const POINTER_EVENTS = ['pointerdown', 'pointerup', 'pointercancel'] as const;

export const useMenuTrigger = (props: MenuTriggerProps): MenuTriggerState => {
  const menuPopoverRef = useMenuContext(ctx => ctx.menuPopoverRef);
  const triggerRef = useMenuContext(ctx => ctx.triggerRef);
  const open = useMenuContext(ctx => ctx.open);
  const openOnContext = useMenuContext(ctx => ctx.openOnContext);
  const setOpen = useMenuContext(ctx => ctx.setOpen);
  const { targetDocument } = useFluent();

  const focusFirst = React.useCallback(() => {
    const firstFocusable = menuPopoverRef.current?.querySelector<HTMLElement>(MENU_ITEM_SELECTOR);
    firstFocusable?.focus();
  }, [menuPopoverRef]);

  // Whether the secondary button is still pressed. macOS fires `contextmenu` on press, so opening then would let the
  // release activate an item under the cursor; Windows fires it on release, when there is no release left to wait for.
  const secondaryPressedRef = React.useRef(false);
  // The pointer that pressed the secondary button, so a deferred open waits for its release only.
  const secondaryPointerIdRef = React.useRef<number | undefined>(undefined);
  const pendingOpen = React.useRef<{
    doc: Document;
    pointerId: number | undefined;
    listener: (e: Event) => void;
  } | null>(null);

  const cancelPendingOpen = React.useCallback(() => {
    pendingOpen.current?.doc.removeEventListener('pointerup', pendingOpen.current.listener, true);
    pendingOpen.current = null;
  }, []);

  React.useEffect(() => {
    const doc = triggerRef.current?.ownerDocument ?? targetDocument;
    if (!openOnContext || !doc) {
      return;
    }

    const onPointer = (event: Event) => {
      const { buttons, pointerId } = event as PointerEvent;
      if (event.type === 'pointercancel') {
        // The press that a pending open waits for won't be released; drop it rather than open on a later release.
        const pending = pendingOpen.current;
        if (
          pending &&
          (pending.pointerId === undefined || pointerId === undefined || pending.pointerId === pointerId)
        ) {
          cancelPendingOpen();
        }
        secondaryPressedRef.current = false;
        return;
      }
      // eslint-disable-next-line no-bitwise
      secondaryPressedRef.current = (buttons & 2) !== 0;
      if (event.type === 'pointerdown' && secondaryPressedRef.current) {
        secondaryPointerIdRef.current = pointerId;
      }
    };
    for (const type of POINTER_EVENTS) {
      doc.addEventListener(type, onPointer, true);
    }

    return () => {
      for (const type of POINTER_EVENTS) {
        doc.removeEventListener(type, onPointer, true);
      }
      secondaryPressedRef.current = false;
      secondaryPointerIdRef.current = undefined;
      // A pending open belongs to `openOnContext`; it must not fire once that is off.
      cancelPendingOpen();
    };
  }, [openOnContext, targetDocument, triggerRef, cancelPendingOpen]);

  React.useEffect(() => cancelPendingOpen, [cancelPendingOpen]);

  // Render-function children receive `onContextMenu` and compose it themselves.
  const consumerChild =
    typeof props.children === 'function' ? undefined : getTriggerChild<TriggerChildProps>(props.children);
  const consumerOnContextMenu = consumerChild?.props.onContextMenu;

  const onContextMenu = useEventCallback((event: React.MouseEvent<HTMLElement>) => {
    consumerOnContextMenu?.(event);

    if (isTargetDisabled(event) || event.isDefaultPrevented()) {
      return;
    }

    event.preventDefault();
    cancelPendingOpen();

    const nativeEvent = event.nativeEvent;
    const fire = () =>
      setOpen(nativeEvent as unknown as React.MouseEvent<HTMLElement>, {
        open: true,
        type: 'menuTriggerContextMenu',
        event: nativeEvent as unknown as React.MouseEvent<HTMLElement>,
      });

    const doc = event.currentTarget.ownerDocument ?? targetDocument;
    if (event.button !== SECONDARY_BUTTON || !secondaryPressedRef.current || !doc) {
      fire();
      return;
    }

    const pointerId = secondaryPointerIdRef.current;
    const listener = (pointerEvent: Event) => {
      const releasedPointerId = (pointerEvent as PointerEvent).pointerId;
      if (pointerId !== undefined && releasedPointerId !== undefined && releasedPointerId !== pointerId) {
        return;
      }
      cancelPendingOpen();
      fire();
    };
    pendingOpen.current = { doc, pointerId, listener };
    doc.addEventListener('pointerup', listener, true);
  });

  const dataOpen = toDataAttributeValue(open);
  const contextMenuOverride: TriggerChildProps | undefined = openOnContext ? { onContextMenu } : undefined;

  // A render function receives the trigger props and places them itself, so it gets this `onContextMenu` in place
  // of the base one and keeps any handler of its own.
  const renderChildren = props.children;
  const children =
    typeof renderChildren === 'function'
      ? (triggerProps: MenuTriggerChildProps) =>
          renderChildren({ ...triggerProps, ...contextMenuOverride } as MenuTriggerChildProps)
      : renderChildren;

  const baseState = useMenuTriggerBase_unstable({ ...props, children, focusFirst });

  if (!baseState.children || !React.isValidElement(baseState.children)) {
    return baseState;
  }

  if (typeof renderChildren === 'function') {
    return {
      ...baseState,
      children: React.cloneElement(baseState.children as React.ReactElement<TriggerChildProps>, {
        'data-open': dataOpen,
      }),
    };
  }

  // Applied like the base props: to the trigger element, through any nested trigger such as a Tooltip.
  return {
    ...baseState,
    children: applyTriggerPropsToChildren<TriggerChildProps>(baseState.children, {
      'data-open': dataOpen,
      ...contextMenuOverride,
    }),
  };
};
