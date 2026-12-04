'use client';

import * as React from 'react';
import { useCardBase_unstable } from '@fluentui/react-card';
import { useMergedRefs } from '@fluentui/react-utilities';

import type { CardContextValue, CardProps, CardState } from './Card.types';
import { toDataAttributeValue } from '../../utils/toDataAttributeValue';

const FOCUSABLE_SELECTOR =
  'a[href], button, input, select, textarea, summary, iframe, [contenteditable]:not([contenteditable="false"]), [tabindex]:not([tabindex="-1"])';

// Copied from packages/react-components/react-card/library/src/components/Card/useCard.ts (not exported there).
const interactiveEventProps = [
  'onClick',
  'onDoubleClick',
  'onMouseUp',
  'onMouseDown',
  'onPointerUp',
  'onPointerDown',
  'onTouchStart',
  'onTouchEnd',
  'onDragStart',
  'onDragEnd',
] as const;

const computeInteractive = (props: CardProps): boolean =>
  !props.disabled && interactiveEventProps.some(eventProp => props[eventProp] !== undefined);

/**
 * Returns the state for a Card component, given its props and ref.
 * The returned state can be modified with hooks before being passed to `renderCard`.
 */
export const useCard = (props: CardProps, ref: React.Ref<HTMLDivElement>): CardState => {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const mergedRef = useMergedRefs(ref, rootRef);

  const shouldRestrictTriggerAction = React.useCallback((event: { target: EventTarget }): boolean => {
    const root = rootRef.current;
    const target = event.target as Partial<HTMLElement> | null;
    if (!root || !target || target === root) {
      return false;
    }
    // Text nodes have no `closest`; fall back to their parent element.
    const element = typeof target.closest === 'function' ? (target as HTMLElement) : target.parentElement;
    const focusable = element?.closest(FOCUSABLE_SELECTOR);
    return !!focusable && focusable !== root && root.contains(focusable);
  }, []);

  const state: CardState = useCardBase_unstable({ shouldRestrictTriggerAction, ...props }, mergedRef);

  if (computeInteractive(props) && !state.selectable && !state.disabled) {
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
