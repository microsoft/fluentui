'use client';

import * as React from 'react';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import {
  dispatchToast as dispatchToastVanilla,
  dismissToast as dismissToastVanilla,
  dismissAllToasts as dismissAllToastsVanilla,
  updateToast as updateToastVanilla,
  playToast as playToastVanilla,
  pauseToast as pauseToastVanilla,
} from './vanilla';
import type { DispatchToastOptions, ToastId, ToasterId, UpdateToastOptions } from './types';

const noop = () => undefined;

/**
 * @param toasterId - If an id is provided all imperative methods control that specific toaster
 * @returns Imperative methods to control toasts
 */
export function useToastController(toasterId?: ToasterId): {
  dispatchToast: (content: React.ReactNode, options?: DispatchToastOptions) => void;
  dismissToast: (toastId: ToastId) => void;
  dismissAllToasts: () => void;
  updateToast: (options: UpdateToastOptions) => void;
  pauseToast: (toastId: ToastId) => void;
  playToast: (toastId: ToastId) => void;
} {
  const { targetDocument } = useFluent();

  return React.useMemo(() => {
    if (!targetDocument) {
      return {
        dispatchToast: noop,
        dismissToast: noop,
        dismissAllToasts: noop,
        updateToast: noop,
        pauseToast: noop,
        playToast: noop,
      };
    }

    return {
      dispatchToast: (content: React.ReactNode, options?: DispatchToastOptions) => {
        const { root, ...restOptions } = options ?? {};
        dispatchToastVanilla(content, { ...restOptions, toasterId, data: { root } }, targetDocument);
      },
      dismissToast: (toastId: ToastId) => {
        dismissToastVanilla(toastId, toasterId, targetDocument);
      },
      dismissAllToasts: () => {
        dismissAllToastsVanilla(toasterId, targetDocument);
      },
      updateToast: (options: UpdateToastOptions) => {
        const { root, ...restOptions } = options;
        updateToastVanilla({ ...restOptions, data: { root }, toasterId }, targetDocument);
      },
      pauseToast: (toastId: ToastId) => {
        pauseToastVanilla(toastId, toasterId, targetDocument);
      },
      playToast: (toastId: ToastId) => {
        playToastVanilla(toastId, toasterId, targetDocument);
      },
    };
  }, [targetDocument, toasterId]);
}
