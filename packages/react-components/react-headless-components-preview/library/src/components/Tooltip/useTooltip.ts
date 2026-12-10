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
  useMergedRefs,
  useIsomorphicLayoutEffect,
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

// Top-layer popup surfaces (Popover, Menu and Dialog surfaces) render as `[popover]` or `<dialog>`.
const POPUP_SELECTOR = '[popover], dialog';
const getEnclosingPopup = (element: Element | null | undefined): Element | null =>
  element?.closest(POPUP_SELECTOR) ?? null;

const isTrueish = (value: unknown): boolean => value === true || value === 'true';

/**
 * Whether the trigger props describe an expanded popup: an `aria-haspopup` trigger (e.g. Menu, Dialog), a `combobox`
 * (implicit `aria-haspopup="listbox"`) or a trigger marked open with `data-open` (e.g. a non-modal PopoverTrigger,
 * which sets no `aria-haspopup`). A plain `aria-expanded` (e.g. a disclosure) doesn't count.
 */
const isExpandedPopupTrigger = (props: AnyProps): boolean =>
  isTrueish(props['aria-expanded']) &&
  (((!!props['aria-haspopup'] || props.role === 'combobox') &&
    props['aria-haspopup'] !== 'false' &&
    props['aria-haspopup'] !== false) ||
    props['data-open'] !== undefined);

// HTML ID reference lists are separated by ASCII whitespace only; other characters (e.g. U+00A0) are valid in IDs.
const ASCII_WHITESPACE = /[\t\n\f\r ]+/;

const isPopoverElement = (target: unknown): boolean =>
  typeof (target as Element | null | undefined)?.hasAttribute === 'function' &&
  (target as Element).hasAttribute('popover');

/** Whether the element targets a `[popover]` element via `popoverTargetElement` (the `popovertarget` attribute). */
const targetsPopoverElement = (element: Element): boolean =>
  'popoverTargetElement' in element && isPopoverElement(element.popoverTargetElement);

/**
 * Whether an ID referenced by the element's `aria-controls` or `aria-details` resolves to a `[popover]` element, e.g.
 * the PopoverSurface a non-modal PopoverTrigger references while open.
 */
const referencesPopoverElement = (element: Element): boolean => {
  const root = element.getRootNode() as Partial<Pick<Document | ShadowRoot, 'getElementById'>>;
  const ids = `${element.getAttribute('aria-controls') ?? ''} ${element.getAttribute('aria-details') ?? ''}`;

  return ids.split(ASCII_WHITESPACE).some(id => {
    if (!id) {
      return false;
    }
    const referenced = root.getElementById?.(id) ?? element.ownerDocument.getElementById(id);
    return isPopoverElement(referenced);
  });
};

/**
 * The same check on the committed trigger element, for attributes applied by a trigger nested inside the Tooltip
 * (e.g. `<Tooltip><PopoverTrigger><button /></PopoverTrigger></Tooltip>`), which the Tooltip's props don't see.
 * A `combobox` has an implicit `aria-haspopup="listbox"` (ARIA 1.2). Components can set `data-open` on an inline
 * disclosure (e.g. an expanded NavCategoryItem), so with no `aria-haspopup` the element must target a `[popover]` via
 * `popoverTargetElement`, or have `data-open` and reference a `[popover]` surface via `aria-controls`/`aria-details`.
 */
const isExpandedPopupElement = (element: Element | null | undefined): boolean =>
  !!element &&
  element.getAttribute('aria-expanded') === 'true' &&
  (((element.hasAttribute('aria-haspopup') || element.getAttribute('role') === 'combobox') &&
    element.getAttribute('aria-haspopup') !== 'false') ||
    targetsPopoverElement(element) ||
    (element.hasAttribute('data-open') && referencesPopoverElement(element)));

// Space-separated ID reference lists that both the child and an outer wrapper may set.
const ID_LIST_PROPS = ['aria-describedby', 'aria-labelledby'];

const mergeIdLists = (...lists: unknown[]): string | undefined => {
  const ids = new Set<string>();
  for (const list of lists) {
    if (typeof list === 'string') {
      list.split(ASCII_WHITESPACE).forEach(id => id && ids.add(id));
    }
  }
  return ids.size > 0 ? Array.from(ids).join(' ') : undefined;
};

/**
 * Merges the props forwarded to the Tooltip by an outer trigger (e.g. `MenuTrigger` cloning the Tooltip element)
 * with the trigger child's own props. Forwarded props win, except that:
 * - event handlers run in sequence: the child's first, so it can still `preventDefault()` the outer trigger's
 *   behavior, then the forwarded one;
 * - `aria-describedby` / `aria-labelledby` ID lists are combined, and omitted when empty so they don't erase the
 *   Tooltip's own reference.
 */
const mergeForwardedTriggerProps = (childProps: AnyProps | undefined, forwardedProps: AnyProps): AnyProps => {
  const merged: AnyProps = { ...childProps, ...forwardedProps };

  for (const key of Object.keys(forwardedProps)) {
    const forwarded = forwardedProps[key];
    const own = childProps?.[key];
    if (isEventHandlerProp(key) && typeof forwarded === 'function' && typeof own === 'function') {
      merged[key] = mergeCallbacks(own as (...args: unknown[]) => void, forwarded as (...args: unknown[]) => void);
    }
  }

  for (const key of ID_LIST_PROPS) {
    const ids = mergeIdLists(childProps?.[key], forwardedProps[key]);
    if (ids === undefined) {
      delete merged[key];
    } else {
      merged[key] = ids;
    }
  }

  return merged;
};

/**
 * Merges refs into a single callback ref, keeping each callback ref's cleanup: a cleanup function returned by a
 * callback ref (React 19) runs on detach instead of calling it with `null`, the same way under React 17, 18 and 19.
 */
const useMergedRefsWithCleanup = <T>(...refs: (React.Ref<T> | undefined)[]): React.RefCallback<T> =>
  React.useMemo(
    () => {
      let cleanups: (() => void)[] = [];

      return (node: T | null) => {
        const previousCleanups = cleanups;
        cleanups = [];
        previousCleanups.forEach(cleanup => cleanup());

        if (node === null) {
          return;
        }

        for (const ref of refs) {
          if (typeof ref === 'function') {
            const cleanup = (ref as (instance: T | null) => unknown)(node);
            cleanups.push(typeof cleanup === 'function' ? (cleanup as () => void) : () => ref(null));
          } else if (ref) {
            (ref as React.RefObject<T | null>).current = node;
            cleanups.push(() => {
              (ref as React.RefObject<T | null>).current = null;
            });
          }
        }
      };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo -- already exhaustive
    [...refs],
  );

/**
 * Create the state required to render Tooltip.
 *
 * @param props - props from this instance of Tooltip
 * @param ref - ref forwarded to the trigger child, e.g. by an outer trigger component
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
  // Latest visibility, so `onVisibleChange` is called outside of a state updater and only for actual changes.
  const visibleRef = React.useRef(visible);
  useIsomorphicLayoutEffect(() => {
    visibleRef.current = visible;
  });

  // Stable, so a fresh inline `onVisibleChange` doesn't change `setVisible` and re-run the effects depending on it.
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
    [clearDelayTimeout, setVisibleInternal, notifyVisibleChange, isControlled],
  );

  // Rendered while hidden, so `aria-labelledby` / `aria-describedby` resolve.
  const alwaysRendered =
    relationship === 'description' || (relationship === 'label' && typeof state.content.children !== 'string');
  const { shouldRender } = useLayerPresence(contentRef, { open: visible, unmountOnClose: !alwaysRendered });
  state.shouldRenderTooltip = shouldRender;

  // Without `hint` support it acts as `manual`, so it never closes an open `auto` popover.
  useLayerOpenState(contentRef, {
    open: visible,
    mode: 'hint',
    onOpenChange: nextOpen => {
      if (!nextOpen) {
        setVisible(undefined, { visible: false });
      }
    },
  });

  // The content never takes focus: listen on the document, ahead of an enclosing DialogSurface.
  useLayerEscape(contentRef, {
    open: visible,
    listen: 'document',
    when: 'always',
    scope: escapeScope,
    onEscape: () => setVisible(undefined, { visible: false }),
  });

  // Whether the trigger currently controls an expanded popup (e.g. an open Menu); assigned below once known.
  const isPopupExpandedRef = React.useRef(false);
  // The mounted trigger element, to check the popup state applied by a trigger nested inside the Tooltip.
  const triggerElementRef = React.useRef<HTMLElement | null>(null);

  // Used to skip showing the tooltip  in certain situations when the trigger is focused.
  // See comments where this is set for more info.
  const ignoreNextFocusEventRef = React.useRef(false);

  // Set while focus that left the trigger for a popup may be restored to it (e.g. after Escape closes the popup), so
  // that restoration doesn't re-show the tooltip. `popup` is the popup focus moved into, if any.
  const focusReturnRef = React.useRef<{ popup: Element | null; release: () => void } | null>(null);

  const releaseFocusReturn = React.useCallback(() => {
    focusReturnRef.current?.release();
    focusReturnRef.current = null;
  }, []);

  React.useEffect(() => releaseFocusReturn, [releaseFocusReturn]);

  const expectFocusReturn = React.useCallback(
    (trigger: Element, popup: Element | null) => {
      releaseFocusReturn();

      // Focus moving anywhere other than the trigger or that popup means it isn't being restored anymore.
      const onFocusIn = (ev: Event) => {
        // The composed path also covers focus moving into a shadow root within the trigger or popup.
        const path = ev.composedPath?.();
        if (path?.includes(trigger) || (popup && path?.includes(popup))) {
          return;
        }
        const target = (path?.[0] ?? ev.target) as Node | null;
        if (target && (trigger.contains(target) || popup?.contains(target))) {
          return;
        }
        releaseFocusReturn();
      };
      targetDocument?.addEventListener('focusin', onFocusIn, true);

      focusReturnRef.current = {
        popup,
        release: () => targetDocument?.removeEventListener('focusin', onFocusIn, true),
      };
    },
    [releaseFocusReturn, targetDocument],
  );

  // Listener for onPointerEnter and onFocus on the trigger element
  const onEnterTrigger = React.useCallback(
    // eslint-disable-next-line react-hooks/preserve-manual-memoization
    (ev: React.PointerEvent<HTMLElement> | React.FocusEvent<HTMLElement>) => {
      if (ev.type === 'focus') {
        const focusReturn = focusReturnRef.current;
        releaseFocusReturn();

        if (ignoreNextFocusEventRef.current) {
          ignoreNextFocusEventRef.current = false;
          return;
        }

        // Focus restored from a popup that is closing or gone (e.g. after Escape closed it).
        const from = (ev as React.FocusEvent<HTMLElement>).relatedTarget;
        if (focusReturn && (!from || !from.isConnected || !!focusReturn.popup?.contains(from))) {
          return;
        }
      }

      // Not while the trigger's popup is open, nor once it closes if the pointer entered meanwhile.
      if (isPopupExpandedRef.current || isExpandedPopupElement(ev.currentTarget)) {
        return;
      }

      setDelayTimeout(() => {
        if (!isPopupExpandedRef.current && !isExpandedPopupElement(triggerElementRef.current)) {
          setVisible(ev, { visible: true });
        }
      }, state.showDelay);

      ev.persist(); // Persist the event since the setVisible call will happen asynchronously
    },
    [releaseFocusReturn, setDelayTimeout, setVisible, state.showDelay],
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

        const to = (ev as React.FocusEvent<HTMLElement>).relatedTarget;
        const trigger = ev.currentTarget;
        const targetPopup = to && !contentRef.current?.contains(to) ? getEnclosingPopup(to) : null;
        // Moving within the same popup (e.g. tabbing between buttons in a dialog) isn't leaving for a popup.
        const leftForPopup = (targetPopup && targetPopup !== getEnclosingPopup(trigger)) || isPopupExpandedRef.current;
        // Only the trigger's blur matters here, not the tooltip content's.
        if (!contentRef.current?.contains(trigger)) {
          if (leftForPopup) {
            expectFocusReturn(trigger, targetPopup);
          } else {
            releaseFocusReturn();
          }
        }
      }

      setDelayTimeout(() => {
        setVisible(ev, { visible: false });
      }, delay);

      ev.persist(); // Persist the event since the setVisible call will happen asynchronously
    },
    [contentRef, expectFocusReturn, releaseFocusReturn, setDelayTimeout, setVisible, state.hideDelay, targetDocument],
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
  // eslint-disable-next-line react-hooks/immutability, react-hooks/refs
  state.content.onPointerUp = mergeCallbacks(state.content.onPointerUp, onPointerUpTrigger);

  const child = getTriggerChild(children);
  const childProps = mergeForwardedTriggerProps(
    child?.props as AnyProps | undefined,
    forwardedProps as AnyProps,
  ) as NonNullable<typeof child>['props'];

  const triggerAriaProps: Pick<TooltipTriggerProps, 'aria-label' | 'aria-labelledby' | 'aria-describedby'> = {};
  const isPopupExpanded = isExpandedPopupTrigger(childProps as AnyProps);

  // Hide the tooltip and drop a pending show once the popup it triggers opens, so it doesn't reappear on close.
  // Only on that transition: a controlled parent keeping `visible` must not be asked to hide it on every render.
  useIsomorphicLayoutEffect(() => {
    const wasPopupExpanded = isPopupExpandedRef.current;
    isPopupExpandedRef.current = isPopupExpanded;
    if (isPopupExpanded && !wasPopupExpanded) {
      setVisible(undefined, { visible: false });
    }
  }, [isPopupExpanded, setVisible]);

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
    ...childProps,
    ref: useMergedRefsWithCleanup<HTMLElement>(
      getReactElementRef<HTMLElement>(child),
      ref,
      keyborgListenerCallbackRef,
      triggerElementRef,
      // If the target prop is not provided, attach targetRef to the trigger element's ref prop
      positioningOptions.target === undefined ? targetRef : undefined,
    ),
    // eslint-disable-next-line react-hooks/refs
    onPointerEnter: useEventCallback(mergeCallbacks(childProps.onPointerEnter, onEnterTrigger)),
    // eslint-disable-next-line react-hooks/refs
    onPointerLeave: useEventCallback(mergeCallbacks(childProps.onPointerLeave, onLeaveTrigger)),
    // eslint-disable-next-line react-hooks/refs
    onFocus: useEventCallback(mergeCallbacks(childProps.onFocus, onEnterTrigger)),
    // eslint-disable-next-line react-hooks/refs
    onBlur: useEventCallback(mergeCallbacks(childProps.onBlur, onLeaveTrigger)),
    // eslint-disable-next-line react-hooks/refs
    onPointerUp: useEventCallback(mergeCallbacks(childProps.onPointerUp, onPointerUpTrigger)),
    // A pointer press on the trigger isn't focus being restored from a popup.
    // eslint-disable-next-line react-hooks/refs
    onPointerDown: useEventCallback(mergeCallbacks(childProps.onPointerDown, releaseFocusReturn)),
  });

  return state;
};
