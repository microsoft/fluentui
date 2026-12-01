'use client';

import * as React from 'react';
import { isHTMLElement, useEventCallback, useForceUpdate } from '@fluentui/react-utilities';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { createToaster } from './vanilla';
import { reportToastStatus, runToastCallbacks } from './vanilla/createToaster';
import type {
  CommonToastDetail,
  ShowToastEventDetail,
  Toast,
  ToastId,
  ToastListenerMap,
  ToastPosition,
  ToasterId,
  ToasterOptions,
} from './types';
import { EVENTS } from './constants';

export function useToaster<TElement extends HTMLElement = HTMLDivElement>(
  options: Partial<ToasterOptions> & {
    /**
     * Removes toasts as soon as they close instead of waiting for their containers to call `remove`, and makes
     * dismiss-all remove queued toasts too. Intended for toasters that render without exit transitions.
     */
    removeOnClose?: boolean;
  } = {},
): {
  isToastVisible: (toastId: ToastId) => boolean;
  /** IDs waiting for a visibility slot at the time of this render. */
  queuedToastIds: ReadonlySet<ToastId>;
  toastsToRender: Map<ToastPosition, Toast[]>;
  pauseAllToasts: () => void;
  playAllToasts: () => void;
  tryRestoreFocus: () => void;
  closeAllToasts: () => void;
} {
  const forceUpdate = useForceUpdate();
  const { toasterId: userToasterId, shortcuts, removeOnClose } = options;
  // Currently the toaster options can never be changed at runtime
  const [toaster] = React.useState(() => createToaster(options));
  const { targetDocument } = useFluent();

  const lastActiveElementRef = React.useRef<HTMLElement | null>(null);

  const isCorrectToaster = useEventCallback((toasterId: ToasterId | undefined) => {
    return toasterId === userToasterId;
  });

  const isFocusShortcut = useEventCallback((e: KeyboardEvent) => {
    if (shortcuts?.focus) {
      return shortcuts.focus(e);
    }
  });

  const pauseAllToasts = React.useCallback(() => {
    toaster.visibleToasts.forEach(toastId => {
      const toast = toaster.toasts.get(toastId);
      toast?.imperativeRef.current?.pause();
    });
  }, [toaster]);

  const playAllToasts = React.useCallback(() => {
    toaster.visibleToasts.forEach(toastId => {
      const toast = toaster.toasts.get(toastId);
      toast?.imperativeRef.current?.play();
    });
  }, [toaster]);

  const getMostRecentVisibleToast = React.useCallback(() => {
    return Array.from(toaster.visibleToasts).reduce((cur, next) => {
      const toast = toaster.toasts.get(next);
      if (!toast) {
        return cur;
      }

      if (!cur) {
        return toast;
      }

      if (cur.order < toast?.order) {
        return toast;
      }

      return cur;
    }, undefined as Toast | undefined);
  }, [toaster]);

  const tryRestoreFocus = React.useCallback(() => {
    const mostRecentToast = getMostRecentVisibleToast();
    if (mostRecentToast?.imperativeRef.current) {
      mostRecentToast.imperativeRef.current.focus();
    } else {
      lastActiveElementRef.current?.focus();
      lastActiveElementRef.current = null;
    }
  }, [getMostRecentVisibleToast]);

  const removeAllToasts = React.useCallback(
    (restoreFocus: boolean) => {
      const activeElement = targetDocument?.activeElement;
      const toasts = toaster.takeAllToasts();
      runToastCallbacks(
        [
          ...toasts.map(toast => () => reportToastStatus(toast, 'dismissed')),
          forceUpdate,
          () => {
            if (!restoreFocus) {
              return;
            }
            const currentActiveElement = targetDocument?.activeElement;
            // A dismissal callback that moved focus (e.g. to a replacement) keeps it, but focus that only fell back
            // to the body because the focused toast was unmounted by a synchronous render is still restored.
            const focusLost =
              !!activeElement &&
              !activeElement.isConnected &&
              (!currentActiveElement || currentActiveElement === targetDocument?.body);
            if (currentActiveElement === activeElement || focusLost) {
              tryRestoreFocus();
            }
          },
        ],
        'Multiple errors occurred while dismissing toasts',
      );
    },
    [toaster, forceUpdate, targetDocument, tryRestoreFocus],
  );

  const closeAllToasts = React.useCallback(() => {
    if (removeOnClose) {
      removeAllToasts(true);
      return;
    }

    const visibleToasts = Array.from(toaster.visibleToasts, toastId => toaster.toasts.get(toastId));
    visibleToasts.forEach(toast => toast?.close());
    tryRestoreFocus();
  }, [toaster, removeOnClose, removeAllToasts, tryRestoreFocus]);

  React.useEffect(() => {
    if (!targetDocument) {
      return;
    }

    const addToastListener = <TType extends keyof ToastListenerMap>(
      eventType: TType,
      callback: ToastListenerMap[TType],
    ) => {
      const listener: ToastListenerMap[TType] = (e: CustomEvent<CommonToastDetail>) => {
        if (!isCorrectToaster(e.detail.toasterId)) {
          return;
        }

        try {
          callback(e as CustomEvent<ShowToastEventDetail>);
        } finally {
          // Render even if a user callback throws, since toaster state may already have changed.
          forceUpdate();
        }
      };

      targetDocument.addEventListener(eventType, listener as () => void);
      return () => targetDocument.removeEventListener(eventType, listener as () => void);
    };

    const buildToast: ToastListenerMap[typeof EVENTS.show] = e => {
      toaster.buildToast(e.detail, forceUpdate);
    };

    const dismissToast: ToastListenerMap[typeof EVENTS.dismiss] = e => {
      toaster.dismissToast(e.detail.toastId);
    };

    const updateToast: ToastListenerMap[typeof EVENTS.update] = e => {
      toaster.updateToast(e.detail);
    };

    const dismissAllToasts: ToastListenerMap[typeof EVENTS.dismissAll] = () => {
      if (removeOnClose) {
        // Programmatic dismissal may happen while focus is outside the toaster, so it doesn't move focus.
        removeAllToasts(false);
      } else {
        toaster.dismissAllToasts();
      }
    };

    const pauseToast: ToastListenerMap[typeof EVENTS.pause] = e => {
      const toast = toaster.toasts.get(e.detail.toastId);
      if (toast) {
        toast.imperativeRef.current?.pause();
      }
    };

    const playToast: ToastListenerMap[typeof EVENTS.play] = e => {
      const toast = toaster.toasts.get(e.detail.toastId);
      if (toast) {
        toast.imperativeRef.current?.play();
      }
    };

    const cleanupBuildListener = addToastListener(EVENTS.show, buildToast);
    const cleanupUpdateListener = addToastListener(EVENTS.update, updateToast);
    const cleanupDismissListener = addToastListener(EVENTS.dismiss, dismissToast);
    const cleanupDismissAllListener = addToastListener(EVENTS.dismissAll, dismissAllToasts);
    const cleanupPauseListener = addToastListener(EVENTS.pause, pauseToast);
    const cleanupPlayListener = addToastListener(EVENTS.play, playToast);

    const focusShortcutListener = (e: KeyboardEvent) => {
      if (isFocusShortcut(e)) {
        pauseAllToasts();
        const mostRecentToast = getMostRecentVisibleToast();

        if (mostRecentToast) {
          lastActiveElementRef.current = isHTMLElement(targetDocument.activeElement)
            ? targetDocument.activeElement
            : null;
          mostRecentToast.imperativeRef.current?.focus();
        }
      }
    };

    targetDocument.addEventListener('keydown', focusShortcutListener);

    return () => {
      cleanupBuildListener();
      cleanupDismissAllListener();
      cleanupUpdateListener();
      cleanupDismissListener();
      cleanupPauseListener();
      cleanupPlayListener();

      targetDocument.removeEventListener('keydown', focusShortcutListener);
    };
  }, [
    toaster,
    forceUpdate,
    targetDocument,
    isCorrectToaster,
    pauseAllToasts,
    getMostRecentVisibleToast,
    isFocusShortcut,
    removeOnClose,
    removeAllToasts,
  ]);

  const toastsToRender = (() => {
    if (!toaster) {
      return new Map<ToastPosition, Toast[]>();
    }

    const toRender = new Map<ToastPosition, Toast[]>();
    const toasts = Array.from(toaster.toasts.values());

    toasts.forEach(toast => {
      const { position } = toast;
      toRender.has(position) || toRender.set(position, []);
      if (position.startsWith('bottom')) {
        toRender.get(position)!.push(toast);
      } else {
        toRender.get(position)!.unshift(toast);
      }
    });

    return toRender;
  })();

  return {
    isToastVisible: toaster.isToastVisible,
    queuedToastIds: new Set(toaster.getQueuedToastIds()),
    toastsToRender,
    pauseAllToasts,
    playAllToasts,
    tryRestoreFocus,
    closeAllToasts,
  };
}
