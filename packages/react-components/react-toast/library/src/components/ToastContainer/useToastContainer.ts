'use client';

import * as React from 'react';
import type { ExtractSlotProps, Slot } from '@fluentui/react-utilities';
import { getReactElementRef, useMergedRefs, useEventCallback, useId, slot } from '@fluentui/react-utilities';
import { useFluent_unstable } from '@fluentui/react-shared-contexts';
import { Delete, Tab } from '@fluentui/keyboard-keys';
import { useFocusableGroup, useFocusFinders } from '@fluentui/react-tabster';
import type { ToasterOptions, ToastStatus } from '../../state';
import type { ToastContainerProps, ToastContainerState } from './ToastContainer.types';
import type { TimerProps } from '../Timer/Timer';
import { Timer } from '../Timer/Timer';
import { isTextField } from '../../utils/textFieldKeys';

const intentPolitenessMap = {
  success: 'assertive',
  warning: 'assertive',
  error: 'assertive',
  info: 'polite',
} as const;

/**
 * `data.root` only supports slot props objects, shorthands (strings, numbers, JSX elements, arrays and other
 * iterables) are ignored, only own enumerable string keys are kept so that the result is never treated as a shorthand.
 */
const getUserRootSlotProps = (value: unknown): ExtractSlotProps<Slot<'div'>> => {
  if (typeof value !== 'object' || value === null || Array.isArray(value) || React.isValidElement(value)) {
    return {};
  }

  if ('$$typeof' in value) {
    // React portals only provide their children as valid root props, other React objects (memo, lazy, context...)
    // do not provide any
    return (value as { $$typeof: unknown }).$$typeof === Symbol.for('react.portal')
      ? { children: (value as { children?: React.ReactNode }).children }
      : {};
  }

  const props: Record<string, unknown> = {};
  for (const key of Object.keys(value)) {
    // the root always renders its own children
    if (key !== 'dangerouslySetInnerHTML') {
      props[key] = (value as Record<string, unknown>)[key];
    }
  }

  return props as ExtractSlotProps<Slot<'div'>>;
};

/**
 * Create the state required to render ToastContainer.
 *
 * The returned state can be modified with hooks such as useToastContainerStyles_unstable,
 * before being passed to renderToastContainer_unstable.
 *
 * @param props - props from this instance of ToastContainer
 * @param ref - reference to root HTMLElement of ToastContainer
 */
export const useToastContainer_unstable = (
  props: ToastContainerProps,
  ref: React.Ref<HTMLElement>,
): ToastContainerState => {
  const {
    visible,
    children,
    close: closeProp,
    remove,
    updateId,
    announce,
    data,
    timeout: timerTimeout,
    politeness: desiredPoliteness,
    intent = 'info',
    pauseOnHover,
    pauseOnWindowBlur,
    imperativeRef,
    tryRestoreFocus,
    content: _content, // `content` is a slot and it's type clashes with the HTMLElement `content` attribute
    onStatusChange: onStatusChangeProp,
    toastId: _toastId,
    toasterId: _toasterId,
    position: _position,
    priority: _priority,
    order: _order,
    timer: _timer,
    // Toaster options are copied onto every toast by `createToaster`
    limit: _limit,
    shortcuts: _shortcuts,
    // the root always renders its own children
    dangerouslySetInnerHTML: _dangerouslySetInnerHTML,
    // root customization is only supported through `data.root`
    root: _root,
    ...rest
  } = props as ToastContainerProps & Pick<ToasterOptions, 'limit' | 'shortcuts'> & { root?: unknown };
  const titleId = useId('toast-title');
  const bodyId = useId('toast-body');
  const toastRef = React.useRef<HTMLDivElement | null>(null);
  const { targetDocument } = useFluent_unstable();
  const [running, setRunning] = React.useState(false);
  const imperativePauseRef = React.useRef(false);
  const focusedToastBeforeClose = React.useRef(false);
  const focusableGroupAttribute = useFocusableGroup({
    tabBehavior: 'limited-trap-focus',
    // Users should only use Tab to focus into the toast
    // Escape is already reserved to dismiss all toasts
    ignoreDefaultKeydown: { Tab: true, Escape: true, Enter: true },
  });

  const close = useEventCallback(() => {
    const activeElement = targetDocument?.activeElement;
    if (activeElement && toastRef.current?.contains(activeElement)) {
      focusedToastBeforeClose.current = true;
    }

    closeProp();
  });
  const onStatusChange = useEventCallback((status: ToastStatus) => onStatusChangeProp?.(null, { status, ...props }));
  const pause = useEventCallback(() => setRunning(false));
  const play = useEventCallback(() => {
    if (imperativePauseRef.current) {
      return;
    }
    const containsActive = !!toastRef.current?.contains(targetDocument?.activeElement ?? null);
    if (timerTimeout < 0) {
      setRunning(true);
      return;
    }

    if (!containsActive) {
      setRunning(true);
    }
  });

  React.useImperativeHandle(imperativeRef, () => ({
    focus: () => {
      if (!toastRef.current) {
        return;
      }

      toastRef.current.focus();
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

  React.useEffect(() => {
    return () => onStatusChange('unmounted');
  }, [onStatusChange]);

  React.useEffect(() => {
    if (!targetDocument) {
      return;
    }

    if (pauseOnWindowBlur) {
      targetDocument.defaultView?.addEventListener('focus', play);
      targetDocument.defaultView?.addEventListener('blur', pause);
      return () => {
        targetDocument.defaultView?.removeEventListener('focus', play);
        targetDocument.defaultView?.removeEventListener('blur', pause);
      };
    }
  }, [targetDocument, pause, play, pauseOnWindowBlur]);

  // Users never actually use ToastContainer as a JSX but imperatively through useToastContainerController
  const userRoot = (data as { root?: unknown }).root;
  const userRootSlot = getUserRootSlotProps(userRoot);
  // wrapped handlers are invoked on the original object to keep inherited (e.g. prototype) methods working
  const userRootHandlers = (typeof userRoot === 'object' ? userRoot : undefined) as
    | Pick<ExtractSlotProps<Slot<'div'>>, 'onMouseEnter' | 'onKeyDown'>
    | null
    | undefined;
  // only the ref of a JSX element `data.root` is kept, merged with the internal ref
  const userRootElementRef = React.isValidElement(userRoot) ? getReactElementRef<HTMLElement>(userRoot) : undefined;
  const rootRef = useMergedRefs(ref, userRootElementRef, toastRef);
  const onMotionFinish = React.useCallback(
    (_: null, { direction }: { direction: 'exit' | 'enter' }) => {
      if (direction === 'exit') {
        remove();
      }

      if (direction === 'enter') {
        // start toast once it's fully animated in
        play();
        onStatusChange('visible');
      }
    },
    [onStatusChange, play, remove],
  );

  const onMouseEnter = useEventCallback((e: React.MouseEvent<HTMLDivElement>) => {
    pause();
    userRootHandlers?.onMouseEnter?.(e);
  });

  const onMouseLeave = useEventCallback((e: React.MouseEvent<HTMLDivElement>) => {
    play();
    userRootHandlers?.onMouseEnter?.(e);
  });

  const { findFirstFocusable, findLastFocusable } = useFocusFinders();
  const onKeyDown = useEventCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === Delete && !isTextField(e.target)) {
      e.preventDefault();
      close();
    }

    if (e.key === Tab && e.currentTarget === e.target) {
      e.preventDefault();
      if (e.shiftKey) {
        findLastFocusable(e.currentTarget)?.focus();
      } else {
        findFirstFocusable(e.currentTarget)?.focus();
      }
    }

    userRootHandlers?.onKeyDown?.(e);
  });

  React.useEffect(() => {
    if (!visible) {
      return;
    }

    const politeness = desiredPoliteness ?? intentPolitenessMap[intent];
    announce(toastRef.current?.textContent ?? '', { politeness });
  }, [announce, desiredPoliteness, toastRef, visible, updateId, intent]);

  React.useEffect(() => {
    return () => {
      if (focusedToastBeforeClose.current) {
        focusedToastBeforeClose.current = false;
        tryRestoreFocus();
      }
    };
  }, [tryRestoreFocus]);

  return {
    components: {
      timer: Timer,
      root: 'div',
    },
    timer: slot.always<TimerProps>({ onTimeout: close, running, timeout: timerTimeout ?? -1 }, { elementType: Timer }),
    root: slot.always(
      {
        // FIXME:
        // `ref` is wrongly assigned to be `HTMLElement` instead of `HTMLDivElement`
        // but since it would be a breaking change to fix it, we are casting ref to it's proper type
        ref: rootRef as React.Ref<HTMLDivElement>,
        children,
        tabIndex: 0,
        role: 'listitem',
        'aria-labelledby': titleId,
        'aria-describedby': bodyId,
        ...rest,
        ...userRootSlot,
        ...focusableGroupAttribute,
        onMouseEnter,
        onMouseLeave,
        onKeyDown,
      },
      { elementType: 'div' },
    ),
    timerTimeout,
    transitionTimeout: 0,
    running,
    visible,
    remove,
    close,
    onTransitionEntering: () => {
      /* no-op */
    },
    updateId,
    nodeRef: toastRef,
    intent,
    titleId,
    bodyId,
    onMotionFinish,
  };
};
