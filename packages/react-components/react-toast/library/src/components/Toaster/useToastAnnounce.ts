'use client';

import * as React from 'react';
import type { Announce } from '../AriaLive';

/**
 * Wraps an aria live announcement function.
 * Aria live announcements can be detrimental once the user is already navigating
 * multiple toasts. Once the user is focused inside the toaster, the announecments should be disabled.
 * @param announce - The aria live announcement function to wrap
 * @returns A function to announce a toast and a ref to attach to the toaster element
 */
export function useToastAnnounce(announce: Announce): {
  announceToast: Announce;
  toasterRef: React.RefCallback<HTMLDivElement>;
} {
  const elementRef = React.useRef<HTMLDivElement | null>(null);
  const announceToast = React.useCallback<Announce>(
    (message, options) => {
      const element = elementRef.current;
      // The toaster can be in a shadow root
      const root = element?.getRootNode() as Document | ShadowRoot | undefined;

      // A window in the background keeps its active element
      const hasFocus = element?.ownerDocument.hasFocus() && element.contains(root?.activeElement ?? null);

      if (!hasFocus) {
        announce(message, options);
      }
    },
    [announce],
  );

  const toasterRef = React.useCallback((el: HTMLDivElement | null) => {
    elementRef.current = el;
  }, []);

  return {
    announceToast,
    toasterRef,
  };
}
