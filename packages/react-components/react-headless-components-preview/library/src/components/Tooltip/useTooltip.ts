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
import { useLayerEscape, useLayerOpenState, useLayerPresence } from '../../hooks/top-layer';

type AnyProps = Record<string, unknown>;

const isEventHandlerProp = (key: string): boolean => /^on[A-Z]/.test(key);

const isTrue = (value: unknown): boolean => value === true || value === 'true';

/**
 * Whether the trigger props describe an expanded popup: an `aria-haspopup` trigger (e.g. Menu), a `combobox`, or a
 * trigger marked open with `data-open` (e.g. a non-modal PopoverTrigger). A plain disclosure doesn't count.
 */
const isExpandedPopupTrigger = (props: AnyProps): boolean =>
  isTrue(props['aria-expanded']) &&
  ((!!props['aria-haspopup'] && props['aria-haspopup'] !== 'false') ||
    props.role === 'combobox' ||
    props['data-open'] !== undefined);

const mergeIdLists = (...lists: unknown[]): string | undefined => {
  const ids = new Set<string>();
  lists.forEach(list => typeof list === 'string' && list.split(/[\t\n\f\r ]+/).forEach(id => id && ids.add(id)));
  return ids.size > 0 ? Array.from(ids).join(' ') : undefined;
};

/**
 * Merges the props an outer trigger (e.g. `MenuTrigger`) forwards to the Tooltip into its trigger child's props.
 * Forwarded props win, except that event handlers run in sequence (the child's first, so it can `preventDefault()`),
 * and an `undefined` forwarded prop doesn't erase the child's (or the Tooltip's fallback `aria-label`).
 */
const mergeForwardedTriggerProps = (childProps: AnyProps = {}, forwardedProps: AnyProps): AnyProps => {
  const merged: AnyProps = { ...childProps };

  Object.keys(forwardedProps).forEach(key => {
    const own = childProps[key];
    const forwarded = forwardedProps[key];
    if (forwarded === undefined) {
      return;
    }
    if (isEventHandlerProp(key) && typeof own === 'function' && typeof forwarded === 'function') {
      merged[key] = mergeCallbacks(own as (...args: unknown[]) => void, forwarded as (...args: unknown[]) => void);
    } else {
      merged[key] = forwarded;
    }
  });

  return merged;
};

/**
 * Resolves the trigger's `aria-describedby` / `aria-labelledby`: the child's own non-empty ID list, or else the
 * Tooltip's, combined with the one an outer trigger forwards. Omitted when empty.
 */
const mergeTriggerIdLists = (
  triggerProps: AnyProps,
  tooltipProps: AnyProps,
  childProps: AnyProps = {},
  forwardedProps: AnyProps,
): AnyProps => {
  const merged: AnyProps = { ...triggerProps };

  ['aria-describedby', 'aria-labelledby'].forEach(key => {
    const ids = mergeIdLists(mergeIdLists(childProps[key]) ?? tooltipProps[key], forwardedProps[key]);
    if (ids === undefined) {
      delete merged[key];
    } else {
      merged[key] = ids;
    }
  });

  return merged;
};

/**
 * Create the state required to render Tooltip.
 *
 * @param props - props from this instance of Tooltip
 * @param ref - ref forwarded to the trigger child
 */
export const useTooltip = (props: TooltipProps, ref?: React.Ref<HTMLElement>): TooltipState => {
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
    visible: _visible,
    escapeScope,
    ...forwardedProps
  } = props;

  const child = getTriggerChild(children);
  const childProps = mergeForwardedTriggerProps(
    child?.props as AnyProps | undefined,
    forwardedProps as AnyProps,
  ) as Partial<TooltipTriggerProps>;

  // Whether the trigger controls an expanded popup (e.g. an open Menu), in which case the tooltip must not show.
  const isPopupExpanded = isExpandedPopupTrigger(childProps as AnyProps);
  // Hidden while the popup is expanded, but kept rendered when it's referenced by `aria-labelledby` / `aria-describedby`.
  const effectiveVisible = visible && !isPopupExpanded;

  const state: TooltipState = {
    positioning,
    showDelay,
    hideDelay,
    relationship,
    visible: effectiveVisible,
    shouldRenderTooltip: effectiveVisible,
    withArrow,
    // Slots
    components: {
      content: 'div',
    },
    content: slot.always(content, {
      defaultProps: {
        role: 'tooltip',
        popover: 'hint',
      },
      elementType: 'div',
    }),
  };

  const positioningOptions = resolvePositioningShorthand(positioning);
  const { targetRef, containerRef, arrowRef } = usePositioning(positioningOptions);
  state.arrowRef = arrowRef;

  state.content.id = useId('tooltip-', state.content.id);
  state.content['data-open'] = toDataAttributeValue(state.visible);

  const contentRef = useMergedRefs(state.content.ref, containerRef);
  state.content.ref = contentRef;

  const [setDelayTimeout, clearDelayTimeout] = useTimeout();

  const isControlled = props.visible !== undefined;
  // Latest visibility, so `onVisibleChange` is called outside of a state updater and only on actual changes.
  const visibleRef = React.useRef(visible);
  useIsomorphicLayoutEffect(() => {
    visibleRef.current = visible;
  }, [visible]);

  const notifyVisibleChange = useEventCallback(
    (ev: React.PointerEvent<HTMLElement> | React.FocusEvent<HTMLElement> | undefined, data: OnVisibleChangeData) =>
      onVisibleChange?.(ev, data),
  );

  const setVisible = React.useCallback(
    (ev: React.PointerEvent<HTMLElement> | React.FocusEvent<HTMLElement> | undefined, data: OnVisibleChangeData) => {
      clearDelayTimeout();
      if (data.visible === visibleRef.current) {
        return;
      }
      // A controlled parent may reject the change, so only track it optimistically when uncontrolled.
      if (!isControlled) {
        visibleRef.current = data.visible;
      }
      setVisibleInternal(data.visible);
      notifyVisibleChange(ev, data);
    },
    [clearDelayTimeout, isControlled, notifyVisibleChange, setVisibleInternal],
  );

  // Rendered while hidden, so `aria-labelledby` / `aria-describedby` resolve.
  const alwaysRendered =
    relationship === 'description' || (relationship === 'label' && typeof state.content.children !== 'string');
  const { shouldRender } = useLayerPresence(contentRef, { open: effectiveVisible, unmountOnClose: !alwaysRendered });
  state.shouldRenderTooltip = shouldRender;

  // Without `hint` support it acts as `manual`, so it never closes an open `auto` popover.
  useLayerOpenState(contentRef, {
    open: effectiveVisible,
    mode: 'hint',
    onOpenChange: nextOpen => {
      if (!nextOpen) {
        setVisible(undefined, { visible: false });
      }
    },
  });

  // The content never takes focus: listen on the document, ahead of an enclosing DialogSurface.
  useLayerEscape(contentRef, {
    open: effectiveVisible,
    listen: 'document',
    when: 'always',
    scope: escapeScope,
    onEscape: () => setVisible(undefined, { visible: false }),
  });

  // Used to skip showing the tooltip  in certain situations when the trigger is focused.
  // See comments where this is set for more info.
  const ignoreNextFocusEventRef = React.useRef(false);

  const isPopupExpandedRef = React.useRef(false);
  useIsomorphicLayoutEffect(() => {
    isPopupExpandedRef.current = isPopupExpanded;
    // Drop a pending show once the popup opens, so the tooltip doesn't appear over it or on close.
    if (isPopupExpanded) {
      clearDelayTimeout();
    }
  }, [isPopupExpanded, clearDelayTimeout]);

  // Hide the tooltip once its trigger's popup opens, so it doesn't reappear on close. Only on that transition, so a
  // controlled parent keeping `visible` isn't asked to hide it on every render. In a passive effect, so a parent's
  // `useEventCallback` handler is already initialized when the trigger mounts expanded.
  const prevPopupExpandedRef = React.useRef(false);
  React.useEffect(() => {
    const wasPopupExpanded = prevPopupExpandedRef.current;
    prevPopupExpandedRef.current = isPopupExpanded;
    if (isPopupExpanded && !wasPopupExpanded) {
      setVisible(undefined, { visible: false });
    }
  }, [isPopupExpanded, setVisible]);

  // Listener for onPointerEnter and onFocus on the trigger element
  const onEnterTrigger = React.useCallback(
    (ev: React.PointerEvent<HTMLElement> | React.FocusEvent<HTMLElement>) => {
      if (ev.type === 'focus' && ignoreNextFocusEventRef.current) {
        ignoreNextFocusEventRef.current = false;
        return;
      }

      if (isPopupExpandedRef.current) {
        return;
      }

      setDelayTimeout(() => {
        if (!isPopupExpandedRef.current) {
          setVisible(ev, { visible: true });
        }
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

      if (isPopupExpandedRef.current) {
        return;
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
      if (isPopupExpandedRef.current) {
        return;
      }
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
  // eslint-disable-next-line react-hooks/immutability, react-hooks/refs
  state.content.onPointerUp = mergeCallbacks(state.content.onPointerUp, onPointerUpTrigger);

  const triggerAriaProps: Pick<TooltipTriggerProps, 'aria-label' | 'aria-labelledby' | 'aria-describedby'> = {};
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

  // Don't render the Tooltip in SSR to avoid hydration errors
  if (isServerSideRender) {
    // eslint-disable-next-line react-hooks/immutability
    state.shouldRenderTooltip = false;
  }

  // Apply the trigger props to the child, either by calling the render function, or cloning with the new props
  // eslint-disable-next-line react-hooks/immutability
  state.children = applyTriggerPropsToChildren(children, {
    ...mergeTriggerIdLists(
      { ...triggerAriaProps, ...childProps },
      triggerAriaProps,
      child?.props as AnyProps | undefined,
      forwardedProps as AnyProps,
    ),
    ref: useMergedRefs(
      getReactElementRef<HTMLElement>(child),
      ref,
      keyborgListenerCallbackRef,
      // If the target prop is not provided, attach targetRef to the trigger element's ref prop
      positioningOptions.target === undefined ? targetRef : undefined,
    ),
    // eslint-disable-next-line react-hooks/refs
    onPointerEnter: mergeCallbacks(childProps.onPointerEnter, onEnterTrigger),
    // eslint-disable-next-line react-hooks/refs
    onPointerLeave: mergeCallbacks(childProps.onPointerLeave, onLeaveTrigger),
    // eslint-disable-next-line react-hooks/refs
    onFocus: mergeCallbacks(childProps.onFocus, onEnterTrigger),
    // eslint-disable-next-line react-hooks/refs
    onBlur: mergeCallbacks(childProps.onBlur, onLeaveTrigger),
    // eslint-disable-next-line react-hooks/refs
    onPointerUp: mergeCallbacks(childProps.onPointerUp, onPointerUpTrigger),
  });

  return state;
};
