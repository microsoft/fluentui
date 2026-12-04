'use client';

import * as React from 'react';
import * as ReactDOM from 'react-dom';
import type { ActiveDescendantImperativeRef } from '@fluentui/react-aria';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { useEventCallback } from '@fluentui/react-utilities';
import type { ComboboxBaseState } from '../utils/ComboboxBase.types';
import { createReactKeyboardEvent } from '../utils/createReactKeyboardEvent';
import { isTabKeyEventHandled, markTabKeyEventHandled } from '../utils/handledTabKeyEvents';

// Avoid importing Tabster's event module, whose dependency graph reaches Tabster's runtime package.
const tabsterMoveFocusEventName = 'tabster:movefocus';

type TabsterMoveFocusEventDetail = {
  by?: string;
  next?: HTMLElement | null;
  relatedEvent?: KeyboardEvent;
};

type UseSelectOptionOnMoveFocusOptions = Pick<
  ComboboxBaseState,
  'getOptionById' | 'multiselect' | 'open' | 'selectOption'
> & {
  activeDescendantController: ActiveDescendantImperativeRef;
};

const isKeyboardEventTargetingTrigger = (event: KeyboardEvent, trigger: HTMLElement) => {
  return event.target === trigger || !!event.composedPath?.().includes(trigger);
};

/**
 * Selects the active option before focus leaves an open single-select trigger through Tabster.
 * @internal
 */
export function useSelectOptionOnMoveFocus<Trigger extends HTMLElement>(
  options: UseSelectOptionOnMoveFocusOptions,
): React.Ref<Trigger> {
  const { activeDescendantController, getOptionById, multiselect, open, selectOption } = options;
  const triggerRef = React.useRef<Trigger>(null);
  const { targetDocument } = useFluent();

  const onTabsterMoveFocus = useEventCallback((event: Event) => {
    const detail = (event as CustomEvent<TabsterMoveFocusEventDetail>).detail;
    const relatedEvent = detail?.relatedEvent;

    if (
      event.defaultPrevented ||
      !relatedEvent ||
      relatedEvent.defaultPrevented ||
      isTabKeyEventHandled(relatedEvent)
    ) {
      return;
    }

    const trigger = triggerRef.current;
    if (!trigger || relatedEvent.key !== 'Tab' || !isKeyboardEventTargetingTrigger(relatedEvent, trigger)) {
      return;
    }

    const activeOptionId = activeDescendantController.active();
    const activeOption = activeOptionId ? getOptionById(activeOptionId) : undefined;
    if (!activeOption) {
      return;
    }

    markTabKeyEventHandled(relatedEvent);
    const syntheticEvent = createReactKeyboardEvent(relatedEvent, trigger);
    const wasFocused = trigger.matches(':focus');
    const focusRoot = trigger.getRootNode() as Document | ShadowRoot;
    const pendingTarget = detail?.by === 'root' && detail.next?.isConnected ? detail.next : undefined;

    try {
      ReactDOM.flushSync(() => selectOption(syntheticEvent.event, activeOption));
    } finally {
      syntheticEvent.release();
    }

    // Selection can open another surface and focus it before Tabster completes its pending move.
    const doc = trigger.ownerDocument;
    let next = focusRoot.activeElement ?? doc.activeElement;
    while (next?.shadowRoot?.activeElement) {
      next = next.shadowRoot.activeElement;
    }
    if (
      wasFocused &&
      next &&
      next !== trigger &&
      next !== doc.body &&
      next !== doc.documentElement &&
      next.isConnected
    ) {
      relatedEvent.preventDefault();
    }

    if (relatedEvent.defaultPrevented) {
      event.preventDefault();
    } else if (pendingTarget && !pendingTarget.isConnected) {
      // Native Tab recalculates its destination after selection replaces the pending root target.
      event.preventDefault();
    }
  });

  React.useEffect(() => {
    if (!targetDocument || !open || multiselect) {
      return;
    }

    targetDocument.addEventListener(tabsterMoveFocusEventName, onTabsterMoveFocus);
    return () => {
      targetDocument.removeEventListener(tabsterMoveFocusEventName, onTabsterMoveFocus);
    };
  }, [multiselect, onTabsterMoveFocus, open, targetDocument]);

  return triggerRef;
}
