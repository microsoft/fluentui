'use client';

import * as React from 'react';
import { useFocusFinders } from '@fluentui/react-tabster';
import { useFluent_unstable } from '@fluentui/react-shared-contexts';
import { elementContains } from '@fluentui/react-utilities';
import type { DialogSurfaceElement } from '../DialogSurface';
import type { DialogModalType } from '../Dialog';

/**
 * Focus first element on content when dialog is opened,
 */
export function useFocusFirstElement(
  open: boolean,
  modalType: DialogModalType,
): React.RefObject<DialogSurfaceElement | null> {
  const { findFirstFocusable } = useFocusFinders();
  const { targetDocument } = useFluent_unstable();
  const dialogRef = React.useRef<DialogSurfaceElement | null>(null);

  const wasOpenRef = React.useRef(false);

  React.useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    const dialog = dialogRef.current;
    if (dialog && wasOpenRef.current) {
      // A change of modalType must not take the focus away from an element inside the open dialog.
      // The surface itself has it when there was nothing else to focus.
      // The dialog, or content of it in a portal, can be in a shadow root
      let activeElement = targetDocument?.activeElement ?? null;
      while (activeElement?.shadowRoot?.activeElement) {
        activeElement = activeElement.shadowRoot.activeElement;
      }
      if (activeElement !== dialog && elementContains(dialog, activeElement)) {
        return;
      }
    }
    wasOpenRef.current = true;
    const element = dialog && findFirstFocusable(dialog);
    if (element) {
      element.focus();
    } else {
      dialogRef.current?.focus(); // https://github.com/microsoft/fluentui/issues/25150
      if (process.env.NODE_ENV === 'development') {
        // eslint-disable-next-line no-console
        console.warn(/** #__DE-INDENT__ */ `
          @fluentui/react-dialog [useFocusFirstElement]:
          A Dialog should have at least one focusable element inside DialogSurface.
          Please add at least a close button either on \`DialogTitle\` action slot or inside \`DialogActions\`
        `);
      }
    }
  }, [findFirstFocusable, open, modalType, targetDocument]);

  return dialogRef;
}
