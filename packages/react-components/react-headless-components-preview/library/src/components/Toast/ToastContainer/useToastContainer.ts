'use client';

import * as React from 'react';
import {
  isHTMLElement,
  slot,
  useEventCallback,
  useId,
  useIsomorphicLayoutEffect,
  useMergedRefs,
} from '@fluentui/react-utilities';
import { useFluent_unstable } from '@fluentui/react-shared-contexts';
import { Delete } from '@fluentui/keyboard-keys';
import { reportToastStatus_unstable } from '@fluentui/react-toast';
import type { ToastPoliteness, ToastStatus, ToasterOptions } from '@fluentui/react-toast';
import type { ToastContainerProps, ToastContainerState } from './ToastContainer.types';
import { usePausableTimer } from './usePausableTimer';

const intentPolitenessMap: Record<NonNullable<ToastContainerProps['intent']>, ToastPoliteness> = {
  success: 'assertive',
  warning: 'assertive',
  error: 'assertive',
  info: 'polite',
};

/**
 * The `useToastContainer` hook processes the props sent to `ToastContainer` and returns state and slot props.
 */
export const useToastContainer = (props: ToastContainerProps, ref: React.Ref<HTMLElement>): ToastContainerState => {
  const {
    visible,
    queued,
    children,
    close: closeProp,
    remove,
    updateId,
    onStatusChange: _onStatusChange,
    data,
    timeout = -1,
    intent = 'info',
    politeness,
    pauseOnHover,
    pauseOnWindowBlur,
    imperativeRef,
    tryRestoreFocus,
    announce,
    content: _content,
    toastId: _toastId,
    toasterId: _toasterId,
    position: _position,
    priority: _priority,
    order: _order,
    root: _root,
    limit: _limit,
    shortcuts: _shortcuts,
    ...rest
  } = props as ToastContainerProps & Pick<ToasterOptions, 'limit' | 'shortcuts'> & { root?: unknown };

  const titleId = useId('toast-title');
  const bodyId = useId('toast-body');
  const toastRef = React.useRef<HTMLDivElement | null>(null);
  const { targetDocument } = useFluent_unstable();
  const [running, setRunning] = React.useState(false);
  const [isFocusWithinStack, setIsFocusWithinStack] = React.useState(false);
  const imperativePauseRef = React.useRef(false);
  const hoverPauseRef = React.useRef(false);
  const windowBlurPauseRef = React.useRef(false);
  const focusedToastBeforeClose = React.useRef(false);
  const hasBeenVisibleRef = React.useRef(false);

  const close = useEventCallback(() => {
    const activeElement = targetDocument?.activeElement;
    if (activeElement && toastRef.current?.contains(activeElement)) {
      focusedToastBeforeClose.current = true;
    }

    closeProp();
  });

  const reportStatus = useEventCallback((status: ToastStatus) => reportToastStatus_unstable(props, status));
  const pause = useEventCallback(() => setRunning(false));
  const play = useEventCallback(() => {
    if (imperativePauseRef.current || hoverPauseRef.current || windowBlurPauseRef.current) {
      return;
    }

    if (timeout < 0) {
      setRunning(true);
      return;
    }

    const activeElement = targetDocument?.activeElement;
    const containsActive = !!(activeElement && toastRef.current?.parentElement?.contains(activeElement));
    if (!containsActive) {
      setRunning(true);
    }
  });

  React.useImperativeHandle(imperativeRef, () => ({
    focus: () => {
      toastRef.current?.focus();
    },
    play: () => {
      imperativePauseRef.current = false;
      play();
    },
    pause: () => {
      imperativePauseRef.current = true;
      pause();
    },
  }));

  const onWindowFocus = useEventCallback(() => {
    windowBlurPauseRef.current = false;
    play();
  });
  const onWindowBlur = useEventCallback(() => {
    windowBlurPauseRef.current = true;
    pause();
  });

  React.useEffect(() => {
    if (visible) {
      hasBeenVisibleRef.current = true;
    }
  }, [visible]);

  const cancelPendingUnmountRef = React.useRef<(() => void) | null>(null);
  React.useEffect(() => {
    cancelPendingUnmountRef.current?.();
    cancelPendingUnmountRef.current = null;
    return () => {
      if (!queued || hasBeenVisibleRef.current) {
        reportStatus('unmounted');
        return;
      }

      let cancelled = false;
      cancelPendingUnmountRef.current = () => {
        cancelled = true;
      };
      queueMicrotask(() => {
        if (!cancelled) {
          reportStatus('unmounted');
        }
      });
    };
  }, [queued, reportStatus]);

  React.useEffect(() => {
    if (!targetDocument || !pauseOnWindowBlur) {
      return;
    }

    targetDocument.defaultView?.addEventListener('focus', onWindowFocus);
    targetDocument.defaultView?.addEventListener('blur', onWindowBlur);
    return () => {
      targetDocument.defaultView?.removeEventListener('focus', onWindowFocus);
      targetDocument.defaultView?.removeEventListener('blur', onWindowBlur);
    };
  }, [targetDocument, onWindowBlur, onWindowFocus, pauseOnWindowBlur]);

  React.useEffect(() => {
    if (isFocusWithinStack) {
      pause();
    } else {
      play();
    }
  }, [isFocusWithinStack, pause, play]);

  useIsomorphicLayoutEffect(() => {
    const stack = toastRef.current?.parentElement;
    if (!stack) {
      return;
    }

    if (isHTMLElement(targetDocument?.activeElement) && stack.contains(targetDocument.activeElement)) {
      setIsFocusWithinStack(true);
      pause();
    }

    const onFocusIn = () => {
      setIsFocusWithinStack(true);
      pause();
    };
    const onFocusOut = (e: FocusEvent) => {
      if (!stack.contains(isHTMLElement(e.relatedTarget) ? e.relatedTarget : null)) {
        setIsFocusWithinStack(false);
      }
    };

    stack.addEventListener('focusin', onFocusIn);
    stack.addEventListener('focusout', onFocusOut);
    return () => {
      stack.removeEventListener('focusin', onFocusIn);
      stack.removeEventListener('focusout', onFocusOut);
    };
  }, [pause, targetDocument, visible]);

  React.useEffect(() => {
    if (!visible) {
      return;
    }

    play();
    reportStatus('visible');
  }, [visible, play, reportStatus, updateId]);

  // Queued toasts must not count down before they are shown.
  usePausableTimer({ timeout, running: running && visible, onTimeout: close, resetKey: updateId });

  const removedToastRef = React.useRef<{ toastId: string; order: number } | null>(null);
  React.useEffect(() => {
    if (visible) {
      removedToastRef.current = null;
    } else if (
      !queued &&
      (!removedToastRef.current ||
        removedToastRef.current.toastId !== props.toastId ||
        removedToastRef.current.order !== props.order)
    ) {
      removedToastRef.current = { toastId: props.toastId, order: props.order };
      remove();
      reportStatus('dismissed');
    }
  }, [visible, queued, props.toastId, props.order, remove, reportStatus]);

  React.useEffect(() => {
    return () => {
      if (focusedToastBeforeClose.current) {
        focusedToastBeforeClose.current = false;
        tryRestoreFocus();
      }
    };
  }, [tryRestoreFocus]);

  React.useEffect(() => {
    if (!visible || !announce) {
      return;
    }
    const resolvedPoliteness = politeness ?? intentPolitenessMap[intent];
    announce(toastRef.current?.textContent ?? '', { politeness: resolvedPoliteness });
  }, [announce, politeness, intent, visible, updateId]);

  const userRootSlot = (data as { root?: React.HTMLAttributes<HTMLDivElement> } | undefined)?.root;

  const onMouseEnter = useEventCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (pauseOnHover) {
      hoverPauseRef.current = true;
      pause();
    }
    userRootSlot?.onMouseEnter?.(e);
  });

  const onMouseLeave = useEventCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (pauseOnHover) {
      hoverPauseRef.current = false;
      play();
    }
    userRootSlot?.onMouseLeave?.(e);
  });

  const onKeyDown = useEventCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === Delete) {
      e.preventDefault();
      close();
    }

    userRootSlot?.onKeyDown?.(e);
  });

  return {
    components: {
      root: 'div',
    },
    root: slot.always(
      {
        ref: useMergedRefs(ref, toastRef),
        children,
        tabIndex: 0,
        role: 'listitem',
        'aria-labelledby': titleId,
        'aria-describedby': bodyId,
        ...rest,
        ...userRootSlot,
        onMouseEnter,
        onMouseLeave,
        onKeyDown,
      },
      { elementType: 'div' },
    ),
    running,
    visible,
    remove,
    close,
    updateId,
    nodeRef: toastRef,
    intent,
    titleId,
    bodyId,
  };
};
