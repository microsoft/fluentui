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
import type { ToastPoliteness, ToastStatus, ToasterOptions } from '@fluentui/react-toast';
import type { ToastContainerProps, ToastContainerState } from './ToastContainer.types';
import { usePausableTimer } from './usePausableTimer';
import { getActiveElement } from '../../../hooks/top-layer/utils';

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
    children,
    close: closeProp,
    remove,
    updateId,
    onStatusChange,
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

  const close = useEventCallback(() => {
    const toast = toastRef.current;
    if (toast?.contains(getActiveElement(toast))) {
      focusedToastBeforeClose.current = true;
    }

    closeProp();
  });

  const reportStatus = useEventCallback((status: ToastStatus) => onStatusChange?.(null, { status, ...props }));
  const pause = useEventCallback(() => setRunning(false));
  const play = useEventCallback(() => {
    if (imperativePauseRef.current || hoverPauseRef.current || windowBlurPauseRef.current) {
      return;
    }

    if (timeout < 0) {
      setRunning(true);
      return;
    }

    const stack = toastRef.current?.parentElement;
    if (!stack?.contains(getActiveElement(stack))) {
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
    return () => reportStatus('unmounted');
  }, [reportStatus]);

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

    if (stack.contains(getActiveElement(stack))) {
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
  }, [pause]);

  React.useEffect(() => {
    if (!visible) {
      return;
    }

    play();
    reportStatus('visible');
  }, [visible, play, reportStatus, updateId]);

  usePausableTimer({ timeout, running, onTimeout: close, resetKey: updateId });

  React.useEffect(() => {
    if (!visible) {
      reportStatus('dismissed');
      remove();
    }
  }, [visible, remove, reportStatus]);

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
  // A consumer `root.ref` is merged, as overwriting the ref would detach `toastRef`
  const mergedRef = useMergedRefs(ref, toastRef, (userRootSlot as { ref?: React.Ref<HTMLElement> } | undefined)?.ref);
  const restHandlers = rest as Pick<
    React.HTMLAttributes<HTMLDivElement>,
    'onMouseEnter' | 'onMouseLeave' | 'onKeyDown'
  >;

  const onMouseEnter = useEventCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (pauseOnHover) {
      hoverPauseRef.current = true;
      pause();
    }
    restHandlers.onMouseEnter?.(e);
    userRootSlot?.onMouseEnter?.(e);
  });

  const onMouseLeave = useEventCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (pauseOnHover) {
      hoverPauseRef.current = false;
      play();
    }
    restHandlers.onMouseLeave?.(e);
    userRootSlot?.onMouseLeave?.(e);
  });

  // Consumer handlers run first, so they can prevent the dismiss.
  const onKeyDown = useEventCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    restHandlers.onKeyDown?.(e);
    userRootSlot?.onKeyDown?.(e);

    if (e.key === Delete && !e.isDefaultPrevented() && !isEditableEvent(e)) {
      e.preventDefault();
      close();
    }
  });

  // Reference the title and body only while an element with their id is mounted in the toast, so the toast never
  // points at a missing element. Watching the DOM also covers custom parts that render `titleId` or `bodyId` and
  // descendants that mount or unmount them without the toast rendering.
  const [parts, setParts] = React.useState({ title: false, body: false });
  useIsomorphicLayoutEffect(() => {
    const toast = toastRef.current;
    if (!toast) {
      return;
    }

    const update = () => {
      const title = containsId(toast, titleId);
      const body = containsId(toast, bodyId);
      setParts(current => (current.title === title && current.body === body ? current : { title, body }));
    };
    update();

    const MutationObserverConstructor = toast.ownerDocument.defaultView?.MutationObserver;
    if (!MutationObserverConstructor) {
      return;
    }
    const observer = new MutationObserverConstructor(update);
    observer.observe(toast, { childList: true, subtree: true, attributes: true, attributeFilter: ['id'] });
    return () => observer.disconnect();
  }, [titleId, bodyId]);

  const state: ToastContainerState = {
    components: {
      root: 'div',
    },
    root: slot.always(
      {
        children,
        tabIndex: 0,
        role: 'listitem',
        'aria-labelledby': parts.title ? titleId : undefined,
        'aria-describedby': parts.body ? bodyId : undefined,
        ...rest,
        ...userRootSlot,
        ref: mergedRef,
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

  return state;
};

/**
 * Whether an element with the id is in the toast. `aria-labelledby` and `aria-describedby` resolve ids in the tree
 * (document or shadow root) of the toast.
 */
const containsId = (toast: HTMLElement, id: string): boolean => {
  const root = toast.getRootNode() as Partial<Pick<Document, 'getElementById'>>;
  const element = root.getElementById?.(id);
  return !!element && element !== toast && toast.contains(element);
};

/**
 * Whether a keydown comes from an editable element, including one in a shadow root inside the toast, where
 * `event.target` is retargeted to the shadow host. A closed shadow root hides where the keydown comes from, so a
 * keydown that a descendant of the toast which may host one receives is treated as editable too.
 */
const isEditableEvent = (event: React.KeyboardEvent<HTMLElement>): boolean => {
  const path = event.nativeEvent.composedPath?.() ?? [];
  for (const target of path) {
    if (target === event.currentTarget) {
      break;
    }
    if (isEditableTarget(target)) {
      return true;
    }
  }
  const origin = path[0] ?? event.target;
  return isEditableTarget(event.target) || (origin !== event.currentTarget && isOpaqueShadowHost(origin));
};

const isEditableTarget = (target: EventTarget): boolean =>
  isHTMLElement(target) &&
  (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
    target.isContentEditable ||
    !!target.closest('[contenteditable]:not([contenteditable="false"])'));

/**
 * The elements that `attachShadow()` accepts besides custom elements
 * (https://dom.spec.whatwg.org/#dom-element-attachshadow).
 */
const SHADOW_HOST_TAGS = new Set([
  'ARTICLE',
  'ASIDE',
  'BLOCKQUOTE',
  'BODY',
  'DIV',
  'FOOTER',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'HEADER',
  'MAIN',
  'NAV',
  'P',
  'SECTION',
  'SPAN',
]);

/**
 * Whether a keyboard event target may be the host of a closed shadow root, whose focused element (e.g. an input) is
 * hidden: an element that can host a shadow root, without an open one. Whether it is focusable doesn't tell, a
 * focusable host (e.g. `<div tabindex="0">`) can delegate the keyboard to an input in its shadow root too.
 */
const isOpaqueShadowHost = (target: EventTarget): boolean =>
  isHTMLElement(target) &&
  !target.shadowRoot &&
  (target.tagName.includes('-') || SHADOW_HOST_TAGS.has(target.tagName.toUpperCase()));
