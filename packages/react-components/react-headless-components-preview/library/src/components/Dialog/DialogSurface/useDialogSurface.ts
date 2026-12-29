'use client';

import * as React from 'react';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { slot, useMergedRefs, useEventCallback, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import { useDialogContext } from '../dialogContext';
import { toDataAttributeValue } from '../../../utils';
import { lockDocumentScroll, unlockDocumentScroll } from '../utils/scroll';
import {
  provideTopLayerParent,
  useDialogLayerOpenState,
  useLayerEscape,
  useLayerPresence,
} from '../../../hooks/top-layer';
import type { DialogSurfaceProps, DialogSurfaceState } from './DialogSurface.types';

/**
 * Create the state required to render DialogSurface.
 * Show/hide, exit and Escape come from the top-layer hooks.
 *
 * @param props - props from this instance of DialogSurface
 * @param ref - reference to root HTMLDialogElement of DialogSurface
 */
export const useDialogSurface = (props: DialogSurfaceProps, ref: React.Ref<HTMLDialogElement>): DialogSurfaceState => {
  const { open, modalType, unmountOnClose, requestOpenChange, dialogTitleId } = useDialogContext();
  const { targetDocument } = useFluent();

  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const mergedRef = useMergedRefs(ref, dialogRef);

  const isNonModal = modalType === 'non-modal';

  const { shouldRender } = useLayerPresence(dialogRef, { open, unmountOnClose });

  // A browser open or close (`popovertarget`, `commandfor`, `<form method="dialog">`) is reported as `surfaceToggle`.
  const topLayerParent = useDialogLayerOpenState(dialogRef, {
    open,
    mode: isNonModal ? 'manual' : 'modal',
    onOpenChange: (nextOpen, { event }) => requestOpenChange({ type: 'surfaceToggle', open: nextOpen, event }),
    // Non-modal: back to the element focused before opening. A modal dialog's `close()` returns focus itself.
    returnFocus: { when: isNonModal ? 'always' : false },
    // Escape is closed through `useLayerEscape` below, never through `cancel`.
    handlesEscape: true,
  });

  // Let React own the close state: block the browser closing a modal on Escape, so `onOpenChange` can veto it.
  useIsomorphicLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!open || isNonModal || !dialog) {
      return;
    }
    const preventCancel = (event: Event) => event.preventDefault();
    dialog.addEventListener('cancel', preventCancel);
    return () => dialog.removeEventListener('cancel', preventCancel);
  }, [open, isNonModal]);

  useIsomorphicLayoutEffect(() => {
    if (!open || modalType === 'non-modal' || !targetDocument) {
      return;
    }
    lockDocumentScroll(targetDocument);
    return () => unlockDocumentScroll(targetDocument);
  }, [open, modalType, targetDocument]);

  // Report every Escape so `onOpenChange` can veto it, unless a newer layer takes it first: a tooltip, a nested
  // dialog, or a popover the browser closes. A control inside that handles Escape prevents it, and the dialog leaves it.
  const { onKeyDown: onEscapeKeyDown } = useLayerEscape(dialogRef, {
    open,
    when: 'always',
    onEscape: event =>
      requestOpenChange({ type: 'escapeKeyDown', open: false, event: event as React.KeyboardEvent<HTMLDialogElement> }),
  });

  const handleKeyDown = useEventCallback((event: React.KeyboardEvent<HTMLDialogElement>) => {
    props.onKeyDown?.(event);
    onEscapeKeyDown(event);

    // When the non-modal surface itself is focused, move Tab to the first
    // focusable descendant explicitly.
    if (
      modalType === 'non-modal' &&
      event.key === 'Tab' &&
      !event.shiftKey &&
      !event.isDefaultPrevented() &&
      event.target === event.currentTarget
    ) {
      const firstFocusable = event.currentTarget.querySelector<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (firstFocusable) {
        event.preventDefault();
        firstFocusable.focus();
      }
    }
  });

  // Backdrop click is detected by checking clicks outside the dialog rect.
  const handleClick = useEventCallback((event: React.MouseEvent<HTMLDialogElement>) => {
    props.onClick?.(event);
    if (modalType !== 'modal' || event.isDefaultPrevented()) {
      return;
    }

    if (event.target !== event.currentTarget) {
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const isBackdropClick =
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom;

    if (isBackdropClick) {
      requestOpenChange({ type: 'backdropClick', open: false, event });
    }
  });

  const state: DialogSurfaceState = {
    components: { root: 'dialog' },
    open,
    unmountOnClose,
    modalType,
    shouldRender,
    root: slot.always(
      {
        role: modalType === 'alert' ? 'alertdialog' : undefined,
        'aria-modal': modalType !== 'non-modal' ? true : undefined,
        'aria-labelledby': props['aria-label'] ? undefined : dialogTitleId || undefined,
        ...props,
        tabIndex: -1,
        ref: mergedRef,
        onKeyDown: handleKeyDown,
        onClick: handleClick,
        popover: modalType === 'non-modal' ? ('manual' as const) : undefined,
        'data-open': toDataAttributeValue(open),
        'data-modal-type': modalType,
      },
      { elementType: 'dialog' },
    ),
  };
  // Layers inside, portaled too, that open with the dialog are shown after it, above it.
  provideTopLayerParent(state.root, topLayerParent);

  return state;
};
