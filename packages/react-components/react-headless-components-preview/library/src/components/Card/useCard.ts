'use client';

import * as React from 'react';
import { useCardBase_unstable } from '@fluentui/react-card';
import { useEventCallback, useMergedRefs } from '@fluentui/react-utilities';

import type { CardContextValue, CardOnSelectionChangeEvent, CardProps, CardState } from './Card.types';
import { toDataAttributeValue } from '../../utils/toDataAttributeValue';

// Focusable elements, plus `label`, whose activation is forwarded to its control.
const INNER_CONTROL_SELECTOR =
  'a[href], button, input, select, textarea, summary, iframe, label, [contenteditable]:not([contenteditable="false"]), [tabindex]:not([tabindex="-1"])';

/**
 * Restricts selection toggling when the event comes from an inner control rather than the card itself.
 * The base hook calls this only from the root's handlers, so `currentTarget` is the card root.
 */
const shouldRestrictTriggerAction = (event: CardOnSelectionChangeEvent): boolean => {
  const root = event.currentTarget as HTMLElement;
  // React events bubble through portals: a target outside the card's DOM is portaled content, e.g. a popover.
  if (!root.contains(event.target as Node)) {
    return true;
  }
  // `composedPath()` includes nodes inside open shadow roots, which `event.target` is retargeted away from.
  for (const node of event.nativeEvent.composedPath()) {
    if (node === root) {
      return false;
    }
    if ((node as Partial<Element>).matches?.(INNER_CONTROL_SELECTOR)) {
      return true;
    }
  }
  return false;
};

/**
 * Returns the state for a Card component, given its props and ref.
 * The returned state can be modified with hooks before being passed to `renderCard`.
 */
export const useCard = (props: CardProps, ref: React.Ref<HTMLDivElement>): CardState => {
  const restrictTriggerAction = props.shouldRestrictTriggerAction ?? shouldRestrictTriggerAction;
  const state: CardState = useCardBase_unstable({ ...props, shouldRestrictTriggerAction: restrictTriggerAction }, ref);

  const checkboxRef = React.useRef<HTMLInputElement>(null);
  const mergedCheckboxRef = useMergedRefs(state.checkbox?.ref, checkboxRef);

  // The base handler cancels Enter before it checks the restriction, which would stop an inner button or link from
  // activating (and a textarea from getting a newline). Skip it for restricted targets; the card's own checkbox and
  // the card itself still toggle on Enter.
  const baseOnKeyDown = state.root.onKeyDown;
  const onKeyDown = useEventCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' && event.target !== checkboxRef.current && restrictTriggerAction(event)) {
      props.onKeyDown?.(event);
      return;
    }
    baseOnKeyDown?.(event);
  });

  /* eslint-disable react-hooks/immutability */
  if (state.selectable) {
    if (state.checkbox) {
      state.checkbox.ref = mergedCheckboxRef;
    }
    state.root.onKeyDown = onKeyDown;
  }
  /* eslint-enable react-hooks/immutability */

  if (state.interactive && !state.selectable) {
    state.root.tabIndex ??= 0;
  }

  // eslint-disable-next-line react-hooks/immutability
  state.root['data-selected'] = toDataAttributeValue(state.selected);
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-disabled'] = toDataAttributeValue(state.disabled);

  return state;
};

/**
 * Returns the context value provided by the nearest Card, enabling child components to
 * read card-level state such as the selectable accessibility properties.
 */
export { useCardContext_unstable as useCardContext } from '@fluentui/react-card';

/**
 * Maps Card state to the context value passed down to child components.
 */
export const useCardContextValue = ({ selectableA11yProps }: CardState): CardContextValue => {
  return { selectableA11yProps };
};
