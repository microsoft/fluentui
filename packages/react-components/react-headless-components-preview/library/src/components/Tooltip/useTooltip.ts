'use client';

import * as React from 'react';
import {
  applyTriggerPropsToChildren,
  getReactElementRef,
  getTriggerChild,
  mergeCallbacks,
  slot,
  useControllableState,
  useEventCallback,
  useForceUpdate,
  useId,
  useIsSSR,
  useIsomorphicLayoutEffect,
  useMergedRefs,
  useTimeout,
} from '@fluentui/react-utilities';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import type { KeyborgFocusInEvent } from '@fluentui/react-tabster';
import { KEYBORG_FOCUSIN, useIsNavigatingWithKeyboard } from '@fluentui/react-tabster';

import type { OnVisibleChangeData, TooltipProps, TooltipState, TooltipTriggerProps } from './Tooltip.types';
import { resolvePositioningShorthand, usePositioning } from '../../positioning';
import { toDataAttributeValue } from '../../utils';
import { useLayerEscape } from '../../hooks/top-layer/useLayerEscape';
import { useLayerOpenStateWith } from '../../hooks/top-layer/useLayerOpenState';
import { observeHints } from '../../hooks/top-layer/hintLayers';
import { useLayerPresence } from '../../hooks/top-layer/useLayerPresence';

/**
 * Create the state required to render Tooltip.
 *
 * @param props - props from this instance of Tooltip
 */
export const useTooltip = (props: TooltipProps): TooltipState => {
  const isServerSideRender = useIsSSR();
  const { targetDocument } = useFluent();

  const [visible, setVisibleInternal] = useControllableState({ state: props.visible, initialState: false });

  const {
    children,
    content,
    positioning = 'above',
    withArrow = false,
    onVisibleChange,
    relationship,
    showDelay = 250,
    hideDelay = 250,
  } = props;

  const state: TooltipState = {
    positioning,
    showDelay,
    hideDelay,
    relationship,
    visible,
    shouldRenderTooltip: visible,
    withArrow,
    // Slots
    components: {
      content: 'div',
    },
    content: slot.always(content, {
      defaultProps: {
        role: 'tooltip',
        popover: 'manual',
      },
      elementType: 'div',
    }),
  };

  const positioningOptions = resolvePositioningShorthand(positioning);
  const { targetRef, containerRef } = usePositioning(positioningOptions);

  state.content.id = useId('tooltip-', state.content.id);
  state.content['data-open'] = toDataAttributeValue(state.visible);

  const contentRef = useMergedRefs(state.content.ref, containerRef);
  state.content.ref = contentRef;

  const [setDelayTimeout, clearDelayTimeout] = useTimeout();

  // The visibility last committed, and the one requested since. Each change is reported once, however many sources
  // (Escape, pointer leave, blur, an outside click, another tooltip) request it before React commits; a vetoed request
  // is reported again.
  const committedVisible = React.useRef(visible);
  const requestedVisible = React.useRef<boolean | undefined>(undefined);
  const rerender = useForceUpdate();
  // Counts reported hides, so a hide queued for later (an outside click) is dropped when the tooltip was asked to hide
  // meanwhile, e.g. by its trigger's `pointerup`, and isn't reported twice.
  const hideRequests = React.useRef(0);
  useIsomorphicLayoutEffect(() => {
    committedVisible.current = visible;
    requestedVisible.current = undefined;
  });

  const setVisible = useEventCallback(
    (ev: React.PointerEvent<HTMLElement> | React.FocusEvent<HTMLElement> | undefined, data: OnVisibleChangeData) => {
      clearDelayTimeout();
      if (data.visible === (requestedVisible.current ?? committedVisible.current)) {
        return;
      }
      requestedVisible.current = data.visible;
      if (!data.visible) {
        hideRequests.current++;
      }
      onVisibleChange?.(ev, data);
      setVisibleInternal(data.visible);
      // A controlled `visible` that stays the same doesn't render, but the request still has to be settled.
      rerender();
    },
  );
  const hide = useEventCallback(() => setVisible(undefined, { visible: false }));
  // A hide to run later, unless the tooltip is asked to hide before it runs.
  const queueHide = (): (() => void) => {
    const requests = hideRequests.current;
    return () => {
      if (hideRequests.current === requests) {
        hide();
      }
    };
  };
  const triggerRef = React.useRef<HTMLElement | null>(null);

  // Rendered while hidden, so `aria-labelledby` / `aria-describedby` resolve.
  const alwaysRendered =
    relationship === 'description' || (relationship === 'label' && typeof state.content.children !== 'string');
  const { shouldRender } = useLayerPresence(contentRef, { open: visible, unmountOnClose: !alwaysRendered });
  state.shouldRenderTooltip = shouldRender;

  // A `manual` popover that acts as a `hint` one, without the browser closing it on its own: it closes on an outside
  // click, when another tooltip, a plain `hint` popover or an `auto` popover is shown, and on an Escape it owns (below).
  // So it never closes an open `auto` popover, and a controlled `visible` keeps it shown until it changes. One tooltip
  // at a time (`hintLayers.ts`): registered each time its content enters the top layer, which asks the one shown before
  // to hide, once.
  useLayerOpenStateWith(
    contentRef,
    {
      open: visible,
      mode: 'manual',
      // Hidden outside React, e.g. by `hidePopover()`.
      onOpenChange: nextOpen => !nextOpen && hide(),
    },
    undefined,
    undefined,
    false,
    hide,
  );
  useIsomorphicLayoutEffect(() => (targetDocument ? observeHints(targetDocument) : undefined), [targetDocument]);

  // An outside click: a pointer pressed and released outside the tooltip. Captured, as the browser's light dismiss
  // ignores `stopPropagation()`. As the browser reports a light dismiss in a later task, the hide waits for one, so a
  // click handler that toggles `visible` sees it still shown.
  React.useEffect(() => {
    const targetWindow = targetDocument?.defaultView;
    if (!visible || !targetDocument || !targetWindow) {
      return;
    }
    let pressedOutside = false;
    let timeout: number | undefined;
    // Not the trigger: it hides the tooltip on its own `pointerup`.
    const isOutside = (event: PointerEvent) => {
      const path = event.composedPath();
      return (
        !!contentRef.current &&
        !path.includes(contentRef.current) &&
        !(triggerRef.current && path.includes(triggerRef.current))
      );
    };
    const onPointerDown = (event: PointerEvent) => {
      pressedOutside = isOutside(event);
    };
    const onPointerUp = (event: PointerEvent) => {
      if (pressedOutside && isOutside(event)) {
        targetWindow.clearTimeout(timeout);
        timeout = targetWindow.setTimeout(queueHide());
      }
      pressedOutside = false;
    };
    targetDocument.addEventListener('pointerdown', onPointerDown, true);
    targetDocument.addEventListener('pointerup', onPointerUp, true);
    return () => {
      targetWindow.clearTimeout(timeout);
      targetDocument.removeEventListener('pointerdown', onPointerDown, true);
      targetDocument.removeEventListener('pointerup', onPointerUp, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, targetDocument, contentRef]);

  // The tooltip's place in the Escape stack, so an older layer, like an enclosing Dialog, leaves the Escapes in scope to
  // it, and it yields to a newer one, like an open Menu or listbox. A window listener closes it last, after the focused
  // control and every React, document and window handler, which can handle, prevent or stop the Escape first.
  useLayerEscape(contentRef, {
    open: visible,
    listen: 'document',
    scope: props.escapeScope,
    onEscape: hide,
  });

  // Used to skip showing the tooltip  in certain situations when the trigger is focused.
  // See comments where this is set for more info.
  const ignoreNextFocusEventRef = React.useRef(false);

  // Listener for onPointerEnter and onFocus on the trigger element
  const onEnterTrigger = React.useCallback(
    // eslint-disable-next-line react-hooks/preserve-manual-memoization
    (ev: React.PointerEvent<HTMLElement> | React.FocusEvent<HTMLElement>) => {
      if (ev.type === 'focus' && ignoreNextFocusEventRef.current) {
        ignoreNextFocusEventRef.current = false;
        return;
      }

      setDelayTimeout(() => {
        setVisible(ev, { visible: true });
      }, state.showDelay);

      ev.persist(); // Persist the event since the setVisible call will happen asynchronously
    },
    [setDelayTimeout, setVisible, state.showDelay],
  );

  const isNavigatingWithKeyboard = useIsNavigatingWithKeyboard();

  // Callback ref that attaches a keyborg:focusin event listener.
  const [keyborgListenerCallbackRef] = React.useState(() => {
    const onKeyborgFocusIn = ((ev: KeyborgFocusInEvent) => {
      // Skip showing the tooltip if focus moved programmatically.
      // For example, we don't want to show the tooltip when a dialog is closed
      // and Tabster programmatically restores focus to the trigger button.
      // See https://github.com/microsoft/fluentui/issues/27576
      if (ev.detail?.isFocusedProgrammatically && !isNavigatingWithKeyboard()) {
        ignoreNextFocusEventRef.current = true;
      }
    }) as EventListener;

    // Save the current element to remove the listener when the ref changes
    let current: Element | null = null;

    // Callback ref that attaches the listener to the element
    return (element: Element | null) => {
      current?.removeEventListener(KEYBORG_FOCUSIN, onKeyborgFocusIn);
      element?.addEventListener(KEYBORG_FOCUSIN, onKeyborgFocusIn);
      current = element;
    };
  });

  // Listener for onPointerLeave and onBlur on the trigger element
  const onLeaveTrigger = React.useCallback(
    // eslint-disable-next-line react-hooks/preserve-manual-memoization
    (ev: React.PointerEvent<HTMLElement> | React.FocusEvent<HTMLElement>) => {
      let delay = state.hideDelay;

      if (ev.type === 'blur') {
        // Hide immediately when losing focus
        delay = 0;

        // The focused element gets a blur event when the document loses focus
        // (e.g. switching tabs in the browser), but we don't want to show the
        // tooltip again when the document gets focus back. Handle this case by
        // checking if the blurred element is still the document's activeElement.
        // See https://github.com/microsoft/fluentui/issues/13541
        ignoreNextFocusEventRef.current = targetDocument?.activeElement === ev.target;
      }

      setDelayTimeout(() => {
        setVisible(ev, { visible: false });
      }, delay);

      ev.persist(); // Persist the event since the setVisible call will happen asynchronously
    },
    [setDelayTimeout, setVisible, state.hideDelay, targetDocument],
  );

  const onPointerUpTrigger = React.useCallback(
    (ev: React.PointerEvent<HTMLElement>) => {
      setVisible(ev, { visible: false });
    },
    [setVisible],
  );

  // Cancel the hide timer when the mouse or focus enters the tooltip, and restart it when the mouse or focus leaves.
  // This keeps the tooltip visible when the mouse is moved over it, or it has focus within.
  // eslint-disable-next-line react-hooks/immutability
  state.content.onPointerEnter = mergeCallbacks(state.content.onPointerEnter, clearDelayTimeout);
  // eslint-disable-next-line react-hooks/immutability, react-hooks/refs
  state.content.onPointerLeave = mergeCallbacks(state.content.onPointerLeave, onLeaveTrigger);
  // eslint-disable-next-line react-hooks/immutability
  state.content.onFocus = mergeCallbacks(state.content.onFocus, clearDelayTimeout);
  // eslint-disable-next-line react-hooks/immutability, react-hooks/refs
  state.content.onBlur = mergeCallbacks(state.content.onBlur, onLeaveTrigger);
  // eslint-disable-next-line react-hooks/immutability
  state.content.onPointerUp = mergeCallbacks(state.content.onPointerUp, onPointerUpTrigger);

  const child = getTriggerChild(children);

  const triggerAriaProps: Pick<TooltipTriggerProps, 'aria-label' | 'aria-labelledby' | 'aria-describedby'> = {};
  const isPopupExpanded =
    child?.props?.['aria-haspopup'] &&
    (child?.props?.['aria-expanded'] === true || child?.props?.['aria-expanded'] === 'true');

  if (relationship === 'label') {
    // aria-label only works if the content is a string. Otherwise, need to use aria-labelledby.
    if (typeof state.content.children === 'string') {
      triggerAriaProps['aria-label'] = state.content.children;
    } else {
      triggerAriaProps['aria-labelledby'] = state.content.id;
    }
  } else if (relationship === 'description') {
    triggerAriaProps['aria-describedby'] = state.content.id;
  }

  // Case 1: Don't render the Tooltip in SSR to avoid hydration errors
  // Case 2: Don't render the Tooltip, if it triggers Menu or another popup and it's already opened
  if (isServerSideRender || isPopupExpanded) {
    // eslint-disable-next-line react-hooks/immutability
    state.shouldRenderTooltip = false;
  }

  // Apply the trigger props to the child, either by calling the render function, or cloning with the new props
  // eslint-disable-next-line react-hooks/immutability
  state.children = applyTriggerPropsToChildren(children, {
    ...triggerAriaProps,
    ...child?.props,
    ref: useMergedRefs(
      getReactElementRef<HTMLButtonElement>(child),
      keyborgListenerCallbackRef,
      triggerRef,
      // If the target prop is not provided, attach targetRef to the trigger element's ref prop
      positioningOptions.target === undefined ? targetRef : undefined,
    ),
    // eslint-disable-next-line react-hooks/refs
    onPointerEnter: useEventCallback(mergeCallbacks(child?.props?.onPointerEnter, onEnterTrigger)),
    // eslint-disable-next-line react-hooks/refs
    onPointerLeave: useEventCallback(mergeCallbacks(child?.props?.onPointerLeave, onLeaveTrigger)),
    // eslint-disable-next-line react-hooks/refs
    onFocus: useEventCallback(mergeCallbacks(child?.props?.onFocus, onEnterTrigger)),
    // eslint-disable-next-line react-hooks/refs
    onBlur: useEventCallback(mergeCallbacks(child?.props?.onBlur, onLeaveTrigger)),
    onPointerUp: useEventCallback(mergeCallbacks(child?.props?.onPointerUp, onPointerUpTrigger)),
  });

  return state;
};
