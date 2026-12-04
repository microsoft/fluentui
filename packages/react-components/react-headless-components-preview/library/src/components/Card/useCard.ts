'use client';

import type * as React from 'react';
import { useCardBase_unstable } from '@fluentui/react-card';

import type { CardContextValue, CardOnSelectionChangeEvent, CardProps, CardState } from './Card.types';
import { toDataAttributeValue } from '../../utils/toDataAttributeValue';

const FOCUSABLE_SELECTOR =
  'a[href], button, input, select, textarea, summary, iframe, [contenteditable]:not([contenteditable="false"]), [tabindex]:not([tabindex="-1"])';

/**
 * Restricts selection toggling when the event comes from a focusable element inside the card.
 * The base hook calls this only from the root's handlers, so `currentTarget` is the card root.
 */
const shouldRestrictTriggerAction = (event: CardOnSelectionChangeEvent): boolean => {
  const root = event.currentTarget as HTMLElement;
  const target = event.target as Node;
  // Text nodes have no `closest`; fall back to their parent element. (No `instanceof`: it fails across iframes.)
  const element = target.nodeType === 1 ? (target as Element) : target.parentElement;
  const focusable = element?.closest(FOCUSABLE_SELECTOR);
  return !!focusable && focusable !== root && root.contains(focusable);
};

/**
 * Returns the state for a Card component, given its props and ref.
 * The returned state can be modified with hooks before being passed to `renderCard`.
 */
export const useCard = (props: CardProps, ref: React.Ref<HTMLDivElement>): CardState => {
  const state: CardState = useCardBase_unstable({ shouldRestrictTriggerAction, ...props }, ref);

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
