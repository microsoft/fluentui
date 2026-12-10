'use client';

import * as React from 'react';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { slot, useMergedRefs, useEventCallback, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import { useDialogInternalContext } from '../dialogContext';
import { toDataAttributeValue } from '../../../utils';
import { lockDocumentScroll, unlockDocumentScroll } from '../utils/scroll';
import { useDialogLayerOpenState, useLayerEscape, useLayerPresence } from '../../../hooks/top-layer';
import { useElementListeners } from '../../../hooks/top-layer/useElementListeners';
import type { DialogSurfaceProps, DialogSurfaceState } from './DialogSurface.types';

const CANCEL_EVENTS = ['cancel'];
const NO_EVENTS: string[] = [];

/**
 * Whether a mouse event is on the `::backdrop`: on the `<dialog>` itself, outside its box.
 */
const isBackdropEvent = (event: React.MouseEvent<HTMLDialogElement>): boolean => {
  if (event.target !== event.currentTarget) {
    return false;
  }
  const rect = event.currentTarget.getBoundingClientRect();
  return (
    event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom
  );
};

/**
 * Create the state required to render DialogSurface.
 * Show/hide, exit and Escape come from the top-layer hooks.
 *
 * @param props - props from this instance of DialogSurface
 * @param ref - reference to root HTMLDialogElement of DialogSurface
 */
export const useDialogSurface = (props: DialogSurfaceProps, ref: React.Ref<HTMLDialogElement>): DialogSurfaceState => {
  const { open, modalType, unmountOnClose, requestOpenChange, dialogTitleId, labelledById } =
    useDialogInternalContext();
  const { targetDocument } = useFluent();

  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const mergedRef = useMergedRefs(ref, dialogRef);

  const isNonModal = modalType === 'non-modal';

  const { shouldRender } = useLayerPresence(dialogRef, { open, unmountOnClose });

  // A browser open or close (`popovertarget`, `commandfor`, `<form method="dialog">`) is reported as `surfaceToggle`.
  useDialogLayerOpenState(dialogRef, {
    open,
    mode: isNonModal ? 'manual' : 'modal',
    onOpenChange: (nextOpen, { event }) => requestOpenChange({ type: 'surfaceToggle', open: nextOpen, event }),
    // Back to the element focused before opening: always when non-modal; for a modal dialog where its `close()` doesn't
    // return focus itself, e.g. when it unmounts while open.
    returnFocus: { when: isNonModal ? 'always' : 'inside' },
  });

  // Whether `useLayerEscape` just reported an Escape keydown, so a `cancel` it causes isn't reported again.
  const escapeKeyDownReported = React.useRef(false);

  // Let React own the close state: block the browser closing a modal on a close request, so `onOpenChange` can veto it.
  // An Escape keydown is reported by `useLayerEscape`; other close requests (e.g. Android back) are reported here.
  const handleCancel = useEventCallback((event: Event) => {
    if (event.target !== event.currentTarget) {
      return;
    }
    if (escapeKeyDownReported.current) {
      escapeKeyDownReported.current = false;
    } else {
      // Before `preventDefault()`, so the consumer's veto is what keeps it open.
      requestOpenChange({ type: 'surfaceToggle', open: false, event });
    }
    event.preventDefault();
  });

  // Kept on the current `<dialog>`, even when React replaces it.
  useElementListeners(dialogRef, handleCancel, () => (open && !isNonModal ? CANCEL_EVENTS : NO_EVENTS));

  // Locks the scroll of the document that the committed `<dialog>` is in, checked after every commit: the `<dialog>`
  // can be replaced by one in another document (e.g. an iframe) while the surface stays mounted and open.
  const lockedDocumentRef = React.useRef<Document | null>(null);
  useIsomorphicLayoutEffect(() => {
    const doc = open && !isNonModal ? dialogRef.current?.ownerDocument ?? targetDocument ?? null : null;
    if (doc !== lockedDocumentRef.current) {
      if (lockedDocumentRef.current) {
        unlockDocumentScroll(lockedDocumentRef.current);
      }
      if (doc) {
        lockDocumentScroll(doc);
      }
      lockedDocumentRef.current = doc;
    }
  });
  useIsomorphicLayoutEffect(
    () => () => {
      if (lockedDocumentRef.current) {
        unlockDocumentScroll(lockedDocumentRef.current);
        lockedDocumentRef.current = null;
      }
    },
    [],
  );

  // Report every Escape so `onOpenChange` can veto it.
  const { onKeyDown: onEscapeKeyDown } = useLayerEscape(dialogRef, {
    open,
    when: 'always',
    onEscape: event => {
      escapeKeyDownReported.current = true;
      // The browser fires `cancel` for a keydown right after it, in the same task.
      (dialogRef.current?.ownerDocument.defaultView ?? targetDocument?.defaultView)?.setTimeout(() => {
        escapeKeyDownReported.current = false;
      }, 0);
      requestOpenChange({ type: 'escapeKeyDown', open: false, event: event as React.KeyboardEvent<HTMLDialogElement> });
    },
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

  // Whether the press that leads to a click started on the backdrop, so drag-selecting text out of the dialog doesn't
  // close it.
  const pressStartedOnBackdrop = React.useRef(false);

  const handlePointerDown = useEventCallback((event: React.PointerEvent<HTMLDialogElement>) => {
    props.onPointerDown?.(event);
    pressStartedOnBackdrop.current = isBackdropEvent(event);
  });

  // Backdrop click is detected by checking clicks outside the dialog rect.
  const handleClick = useEventCallback((event: React.MouseEvent<HTMLDialogElement>) => {
    props.onClick?.(event);
    const startedOnBackdrop = pressStartedOnBackdrop.current;
    pressStartedOnBackdrop.current = false;

    if (modalType !== 'modal' || event.isDefaultPrevented()) {
      return;
    }

    // `detail` is 0 for a click without a pointer press, e.g. from the keyboard or `click()`, whose coordinates are 0.
    if (event.detail !== 0 && startedOnBackdrop && isBackdropEvent(event)) {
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
        ...props,
        'aria-labelledby':
          props['aria-labelledby'] ?? (props['aria-label'] ? undefined : (labelledById ?? dialogTitleId) || undefined),
        tabIndex: props.tabIndex ?? -1,
        ref: mergedRef,
        onKeyDown: handleKeyDown,
        onPointerDown: handlePointerDown,
        onClick: handleClick,
        popover: modalType === 'non-modal' ? ('manual' as const) : undefined,
        'data-open': toDataAttributeValue(open),
        'data-modal-type': modalType,
      },
      { elementType: 'dialog' },
    ),
  };

  return state;
};
